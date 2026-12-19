import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import {
  MessageBoxDialogExchangeRequest,
  MessageBoxIntegrationOrigin,
  type MessageBoxDialogCurrentResponse,
  type MessageBoxDialogLaunchRequest,
  type MessageBoxDialogSdkConfirmRequestV1,
  type MessageBoxDialogSdkFrameMetadataV1,
  type MessageBoxHistoryQuery,
} from '@app/contracts';
import { DialogEmbedFacade, DialogSdkConfirmationFacade } from '#modules/integrations';
import { AccessFacade } from '#modules/access';
import { HistoryFacade, TransferStateFacade, type HistoryReadQuery } from '#modules/messaging';
import {
  DatabaseUnavailableError,
  TransactionBusyError,
  TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { DialogScopeProducer } from './dialog-scope.js';
import { runDialogTransaction } from './dialog-transaction.js';
const exchangeTransactionBudgetMs = 5000;

class DialogHttpDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
class DialogRevisionConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}
type DialogReadScope = Readonly<{ subjectId: string; scopeRevision: number }>;

function assertDialogReadScope(current: DialogReadScope, planned: DialogReadScope): void {
  if (current.subjectId !== planned.subjectId || current.scopeRevision !== planned.scopeRevision)
    throw new DialogRevisionConflict();
}

export type DialogHeaders = Readonly<{
  authorization: unknown;
  cookie: unknown;
  revision: unknown;
}>;
export function dialogCredential(h: DialogHeaders, prefix: 'Bearer' | 'Integration'): string {
  if (h.cookie !== undefined || typeof h.authorization !== 'string') throw new DialogHttpDenied();
  const m = new RegExp('^' + prefix + ' ([A-Za-z0-9_.-]{1,256})$').exec(h.authorization);
  if (!m?.[1]) throw new DialogHttpDenied();
  return m[1];
}
@Injectable()
export class DialogOwners {
  constructor(
    readonly access: AccessFacade,
    readonly history: HistoryFacade,
    readonly scopes: DialogScopeProducer,
    readonly transfers: TransferStateFacade,
  ) {}
}
@Injectable()
export class DialogEmbedUseCase {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly sdkConfirmation: DialogSdkConfirmationFacade,
    private readonly runner: TransactionRunner,
    private readonly owners: DialogOwners,
  ) {}
  async launch(
    h: DialogHeaders,
    input: MessageBoxDialogLaunchRequest,
    profile: 'legacy' | 'sdk-launch' = 'legacy',
  ): Promise<unknown> {
    const proof = await this.dialog.launch(
      {
        credential: dialogCredential(h, 'Integration'),
        assertion: input.assertion,
        origin: input.parentOrigin,
        subjectId: input.subjectId,
      },
      profile,
    );
    return this.run(proof, { subjectId: input.subjectId }, async (scope) => {
      await this.discover(scope, proof);
      return this.dialog.issue(scope, proof);
    });
  }
  async confirmSdk(h: DialogHeaders, input: MessageBoxDialogSdkConfirmRequestV1): Promise<void> {
    const { proof, subjectId } = await this.sdkConfirmation.confirmProof({
      credential: dialogCredential(h, 'Integration'),
      assertion: input.assertion,
      code: input.code,
    });
    await this.run(proof, { subjectId }, async (scope) => {
      await this.discover(scope, proof);
      await this.sdkConfirmation.confirm(scope, proof);
    });
  }
  async validateFrame(rawCode: unknown): Promise<Readonly<{ parentOrigin: string }>> {
    const { parentOrigin } = await this.validateFrameBinding(rawCode);
    return { parentOrigin };
  }
  async validateFrameBinding(rawCode: unknown): Promise<
    Readonly<{
      reference: string;
      parentOrigin: string;
      correlation?: MessageBoxDialogSdkFrameMetadataV1['correlation'];
    }>
  > {
    const code = MessageBoxDialogExchangeRequest.shape.code.safeParse(rawCode);
    if (!code.success) throw new DialogHttpDenied();
    const proof = await this.dialog.code(code.data);
    const { subjectId } = await this.run(proof, {}, (scope) => this.dialog.current(scope, proof));
    return this.run(proof, { subjectId }, async (scope) => {
      await this.discover(scope, proof);
      const current = await this.dialog.current(scope, proof);
      const reference = MessageBoxDialogExchangeRequest.shape.reference.safeParse(current.id);
      const origin = MessageBoxIntegrationOrigin.safeParse(current.parentOrigin);
      if (!reference.success || !origin.success) throw new DialogHttpDenied();
      const binding = { reference: reference.data, parentOrigin: origin.data };
      if (current.sdkGrant === undefined) return binding;
      const sdk = current.sdkGrant.binding;
      if (sdk === undefined) throw new DialogHttpDenied();
      return { ...binding, correlation: sdk.correlation };
    });
  }
  async exchange(h: DialogHeaders, input: MessageBoxDialogExchangeRequest): Promise<unknown> {
    if (h.cookie !== undefined || h.authorization !== undefined) throw new DialogHttpDenied();
    const proof = await this.dialog.code(input.code);
    const deadline = performance.now() + exchangeTransactionBudgetMs;
    try {
      const subjectId = await this.run(
        proof,
        { deadline },
        async (scope) => (await this.dialog.current(scope, proof)).subjectId,
      );
      return await this.run(proof, { subjectId, deadline }, async (scope) => {
        await this.discover(scope, proof);
        return this.dialog.exchange(scope, proof, input.reference);
      });
    } catch (error) {
      if (!(error instanceof TransactionBusyError)) throw error;
      return this.recheckBusyExchange(proof, deadline, error);
    }
  }
  private async recheckBusyExchange(
    proof: unknown,
    deadline: number,
    busy: TransactionBusyError,
  ): Promise<never> {
    while (performance.now() < deadline) {
      try {
        // Let admission observe the committed code under T10 without running exchange again.
        await this.run(proof, { deadline }, () => Promise.resolve());
        break;
      } catch (error) {
        if (error instanceof DatabaseUnavailableError || performance.now() >= deadline) break;
        if (!(error instanceof TransactionBusyError)) throw error;
      }
    }
    throw busy;
  }
  async current(h: DialogHeaders): Promise<z.infer<typeof MessageBoxDialogCurrentResponse>> {
    const proof = await this.dialog.bearer(dialogCredential(h, 'Bearer'), 'read');
    const planned = await this.run(proof, {}, (scope) => this.dialog.current(scope, proof));
    return this.run(proof, { subjectId: planned.subjectId }, async (scope) => {
      const current = await this.dialog.current(scope, proof);
      assertDialogReadScope(current, planned);
      const context = await this.owners.access.resolveCurrentContext(scope, {
        kind: 'dialog_iframe',
        proof,
      });
      await this.discoverHistoryAccounts(scope, proof, current.subjectId, context);
      return {
        purpose: 'dialog',
        subjectId: current.subjectId,
        scopeRevision: current.scopeRevision,
        expiresAt: current.expiresAt,
      };
    });
  }
  snapshot(h: DialogHeaders): Promise<unknown> {
    return this.read(h);
  }
  history(h: DialogHeaders, query: MessageBoxHistoryQuery): Promise<unknown> {
    return this.read(h, query);
  }
  private async read(h: DialogHeaders, query?: MessageBoxHistoryQuery): Promise<unknown> {
    const proof = await this.dialog.bearer(dialogCredential(h, 'Bearer'), 'read');
    const state = await this.run(proof, {}, (scope) => this.dialog.current(scope, proof));
    if (
      query &&
      (state.scopeRevision > 1 || h.revision !== undefined) &&
      String(state.scopeRevision) !== h.revision
    )
      throw new DialogRevisionConflict();
    const accounts = await this.run(proof, { subjectId: state.subjectId }, (scope) =>
      this.discover(scope, proof, state),
    );
    return this.run(proof, { subjectId: state.subjectId, accounts }, async (scope) => {
      const s = await this.dialog.current(scope, proof);
      assertDialogReadScope(s, state);
      const context = await this.owners.access.resolveCurrentContext(scope, {
        kind: 'dialog_iframe',
        proof,
      });
      const selection: HistoryReadQuery = query
        ? {
            subjectId: s.subjectId,
            messenger: query.messenger ?? null,
            includeCalls: query.include_calls === '1',
            cursor: query.cursor ?? null,
            direction: query.direction ?? null,
          }
        : this.query(s.subjectId);
      const input = {
        query: selection,
        integrationProof: await this.owners.scopes.issue(scope, proof),
      };
      if (selection.includeCalls)
        return this.owners.history.executeWithCallsInScope(scope, context, input);
      const history = await this.owners.history.executeInScope(scope, context, input);
      if (query) return history;
      return this.snapshotResult(scope, proof, { state: s, context, history, accounts });
    });
  }
  private async snapshotResult(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      state: Awaited<ReturnType<DialogEmbedFacade['current']>>;
      context: object;
      history: Awaited<ReturnType<HistoryFacade['executeInScope']>>;
      accounts: readonly string[];
    }>,
  ): Promise<unknown> {
    const s = input.state;
    const transfer = await this.owners.transfers.executeInScope(scope, input.context, {
      subjectId: s.subjectId,
      accountIds: input.accounts,
    });
    await this.dialog.current(scope, proof);
    return {
      current: transfer.current,
      targets: transfer.targets,
      candidates: transfer.candidates,
      requiresAck: transfer.requiresAck,
      subjectId: s.subjectId,
      scopeRevision: s.scopeRevision,
      expiresAt: s.expiresAt,
      history: input.history,
    };
  }
  private async discover(
    scope: TransactionScope,
    proof: unknown,
    plannedScope?: DialogReadScope,
  ): Promise<readonly string[]> {
    const s = await this.dialog.current(scope, proof);
    if (plannedScope) assertDialogReadScope(s, plannedScope);
    const context = await this.owners.access.resolveCurrentContext(scope, {
      kind: 'dialog_iframe',
      proof,
    });
    const historyAccounts = await this.discoverHistoryAccounts(scope, proof, s.subjectId, context);
    const transferAccounts = await this.owners.transfers.discoverInScope(
      scope,
      context,
      s.subjectId,
    );
    return [...new Set([...historyAccounts, ...transferAccounts])].sort();
  }
  private async discoverHistoryAccounts(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
    context: object,
  ): Promise<readonly string[]> {
    return this.owners.history.discoverInScope(scope, context, {
      query: this.query(subjectId),
      integrationProof: await this.owners.scopes.issue(scope, proof),
    });
  }
  private query(subjectId: string): HistoryReadQuery {
    return { subjectId, messenger: null, includeCalls: false, cursor: null, direction: null };
  }
  private run<T>(
    proof: unknown,
    plan: Readonly<{ subjectId?: string; accounts?: readonly string[]; deadline?: number }>,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    const { tenantId } = this.dialog.resolve(proof);
    return runDialogTransaction(this.runner, { ...plan, tenantId, proof }, work);
  }
}

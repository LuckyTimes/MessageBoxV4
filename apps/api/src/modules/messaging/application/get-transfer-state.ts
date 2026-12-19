import { resolveWorkspaceRead, workspaceRead } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import {
  TransactionRunner,
  TransactionBusyError,
  type TransactionRequest,
} from '#platform/database/transaction-runner';
import type { TransactionScope, LockKey } from '#platform/database/transaction-scope';
import { ChannelConsentPolicy } from './channel-consent-policy.js';
import {
  DialogTransferRepository,
  TransferStateFacade,
  type TransferState,
} from './dialog-transfer.js';
import { SessionStateReader, SessionResourceUnavailableError } from './session-state.facade.js';

class TransferAccountPlanChanged extends Error {}
interface ReadPlan {
  readonly proof: unknown;
  readonly tenantId: string;
  readonly subjectId: string;
  readonly accountIds?: readonly string[];
}
function request(input: ReadPlan): TransactionRequest {
  const { tenantId, subjectId } = input;
  const accounts = (input.accountIds ?? []).map((id): LockKey => ({
    rank: 20,
    namespace: 'connections-account',
    tenantId,
    resourceId: id,
    mode: 'shared',
  }));
  return {
    admission: input.proof,
    operationId: input.accountIds === undefined ? 'transfer-state:discover' : 'transfer-state',
    locks: [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      ...accounts,
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: subjectId,
        mode: 'shared',
      },
    ],
  };
}
@Injectable()
export class ReadTransferStateOperation {
  constructor(
    private readonly policy: ChannelConsentPolicy,
    private readonly transfers: DialogTransferRepository,
    private readonly states: SessionStateReader,
  ) {}
  async discover(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
  ): Promise<readonly string[]> {
    const read = workspaceRead(proof);
    const context = await this.policy.context(scope, read.proof, read.kind);
    return this.discoverInContext(scope, context, subjectId);
  }
  async discoverInContext(
    scope: TransactionScope,
    context: object,
    subjectId: string,
  ): Promise<readonly string[]> {
    const read = await this.policy.loadTransferState(scope, context, subjectId);
    const data = await this.transfers.load(scope, subjectId, read.loaded.subject.assignmentVersion);
    await this.policy.revalidateTransferState(scope, read);
    return Object.freeze([...new Set(data.routes.map((route) => route.accountId))].sort());
  }
  async execute(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
    declaredAccounts: readonly string[],
  ): Promise<TransferState> {
    const read = workspaceRead(proof);
    const context = await this.policy.context(scope, read.proof, read.kind);
    return this.executeInContext(scope, context, { subjectId, accountIds: declaredAccounts });
  }
  async executeInContext(
    scope: TransactionScope,
    context: object,
    input: Readonly<{ subjectId: string; accountIds: readonly string[] }>,
  ): Promise<TransferState> {
    const subjectId = input.subjectId,
      declaredAccounts = input.accountIds;
    const read = await this.policy.loadTransferState(scope, context, subjectId);
    const data = await this.transfers.load(scope, subjectId, read.loaded.subject.assignmentVersion);
    if (data.routes.some((route) => !declaredAccounts.includes(route.accountId)))
      throw new TransferAccountPlanChanged();
    const targets = await this.policy.targets(scope, read);
    const candidates = [];
    for (const route of data.routes) {
      if (await this.policy.transferStateEligible(scope, read, { route, data }))
        candidates.push(route);
    }
    const current = await this.states.findInContext(scope, context, subjectId);
    if (current === null) throw new SessionResourceUnavailableError();
    await this.policy.revalidateTransferState(scope, read);
    return Object.freeze({
      current,
      requiresAck: data.requiresAck,
      targets,
      candidates: Object.freeze(candidates),
    });
  }
}
@Injectable()
export class GetTransferStateUseCase extends TransferStateFacade {
  discoverInScope(
    scope: TransactionScope,
    context: object,
    subjectId: string,
  ): Promise<readonly string[]> {
    return this.operation.discoverInContext(scope, context, subjectId);
  }
  executeInScope(
    scope: TransactionScope,
    context: object,
    input: Readonly<{ subjectId: string; accountIds: readonly string[] }>,
  ): Promise<TransferState> {
    return this.operation.executeInContext(scope, context, input);
  }

  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: ReadTransferStateOperation,
  ) {
    super();
  }
  async execute(proof: unknown, subjectId: string): Promise<TransferState> {
    const id = subjectId.toLowerCase();
    const { read, tenantId } = resolveWorkspaceRead(proof, this.authentication);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const accountIds = await this.transactions.run(
        request({ proof: read.proof, tenantId, subjectId: id }),
        (scope) => this.operation.discover(scope, proof, id),
      );
      try {
        return await this.transactions.run(
          request({ proof: read.proof, tenantId, subjectId: id, accountIds }),
          (scope) => this.operation.execute(scope, proof, id, accountIds),
        );
      } catch (error: unknown) {
        if (!(error instanceof TransferAccountPlanChanged)) throw error;
      }
    }
    throw new TransactionBusyError();
  }
}

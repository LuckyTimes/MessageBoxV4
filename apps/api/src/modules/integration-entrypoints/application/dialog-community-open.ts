import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  MessageBoxDialogCommunityOpenResponse,
  MessageBoxDialogRevision,
  type MessageBoxDialogCommunityOpenRequest,
  type MessageBoxDialogCommunityTreeQuery,
  type MessageBoxDialogCommunityTreeResponse,
} from '@app/contracts';
import { DialogEmbedFacade } from '#modules/integrations';
import {
  CommunityOpenAuthority,
  ScopedCommunityTree,
  type PreparedCommunityOpen,
} from '#modules/media-entrypoints';
import { sqlState } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  TransactionBusyError,
  TransactionRunner,
} from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { dialogCredential, type DialogHeaders } from './dialog-embed-api.js';

class CommunityScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';

  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}

class CommunityTargetUnavailable extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';

  constructor() {
    super('Resource unavailable.');
  }
}

@Injectable()
export class DialogCommunityOpen {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly transactions: TransactionRunner,
    private readonly authority: CommunityOpenAuthority,
    private readonly tree: ScopedCommunityTree,
  ) {}

  async projection(
    headers: DialogHeaders,
    input: MessageBoxDialogCommunityTreeQuery,
    signal: AbortSignal,
  ): Promise<MessageBoxDialogCommunityTreeResponse> {
    const { proof, current } = await this.readSource(headers, signal);
    const result = await this.tree.read(
      {
        accountId: input.accountId,
        sourceSubjectId: current.subjectId,
        credential: { kind: 'dialog_iframe', proof, scopeRevision: current.scopeRevision },
      },
      signal,
    );
    await this.readCurrent(proof, current.scopeRevision, signal);
    return result;
  }

  async execute(
    headers: DialogHeaders,
    input: MessageBoxDialogCommunityOpenRequest,
    signal: AbortSignal,
  ): Promise<MessageBoxDialogCommunityOpenResponse> {
    const token = dialogCredential(headers, 'Bearer');
    const mutation = await this.dialog.bearer(token);
    const { proof: read, current: source } = await this.readSource(headers, signal);
    const readCurrent = () => this.readCurrent(read, source.scopeRevision, signal);
    const selected = {
      accountId: input.accountId,
      sourceSubjectId: source.subjectId,
      credential: {
        kind: 'dialog_iframe',
        proof: read,
        scopeRevision: source.scopeRevision,
      } as const,
    };
    const usesSelectors = input.rootId.startsWith('ct1.');
    const resolved = usesSelectors ? await this.tree.resolve(selected, input, signal) : null;
    if (usesSelectors && !resolved) {
      await readCurrent();
      throw new CommunityTargetUnavailable();
    }
    const result = await this.authority
      .withPreparedOpen({ ...selected, ...(resolved?.pair ?? input) }, signal, (prepared) =>
        this.open(
          { mutation, read },
          source,
          prepared,
          resolved ? (scope) => this.tree.confirm(scope, selected, resolved, prepared) : undefined,
        ),
      )
      .catch(async (error: unknown) => {
        if (error instanceof TransactionBusyError) await readCurrent();
        if (!(error instanceof DomainError) && /^[0-9A-Z]{5}$/u.test(sqlState(error) ?? ''))
          throw new DatabaseUnavailableError();
        throw error;
      });
    if (result) return result;

    // A competing transition can invalidate the pair during network preparation.
    await readCurrent();
    throw new CommunityTargetUnavailable();
  }

  private async readSource(headers: DialogHeaders, signal: AbortSignal) {
    const token = dialogCredential(headers, 'Bearer');
    const proof = await this.dialog.bearer(token, 'read');
    const revision = MessageBoxDialogRevision.safeParse(headers.revision);
    if (!revision.success) throw new CommunityScopeConflict();
    return { proof, current: await this.readCurrent(proof, revision.data, signal) };
  }

  private readCurrent(proof: object, revision: number, signal: AbortSignal) {
    return this.transactions.run(
      { admission: proof, operationId: randomUUID(), locks: [this.tenantLock(proof)], signal },
      (scope) => this.requireCurrent(scope, proof, revision),
    );
  }

  private open(
    proofs: Readonly<{ mutation: object; read: object }>,
    source: Readonly<{ id: string; subjectId: string; scopeRevision: number }>,
    prepared: PreparedCommunityOpen,
    confirm?: (scope: TransactionScope) => Promise<boolean>,
  ): Promise<MessageBoxDialogCommunityOpenResponse> {
    return this.transactions.run(
      {
        admission: proofs.mutation,
        operationId: randomUUID(),
        locks: prepared.locks,
        signal: prepared.signal,
      },
      async (scope) => {
        // Both proofs come from the same bearer. The owners reuse the admitted read state
        // under T10, while admission, transition and commit still validate the mutation proof.
        await this.dialog.revalidateAdmission(scope, proofs.read);
        const current = await this.requireCurrent(scope, proofs.mutation, source.scopeRevision);
        if (current.id !== source.id || current.subjectId !== source.subjectId)
          throw new CommunityTargetUnavailable();
        if (confirm && !(await confirm(scope))) throw new CommunityTargetUnavailable();
        const target = confirm
          ? await prepared.findTarget(scope)
          : await prepared.openTarget(scope);
        if (!target) throw new CommunityTargetUnavailable();
        const next = await this.dialog.transition(scope, proofs.mutation, {
          revision: source.scopeRevision,
          subjectId: target.subjectId,
          revoked: false,
        });
        return MessageBoxDialogCommunityOpenResponse.parse({
          status: 'opened',
          subjectId: next.subjectId,
          conversationId: target.conversationId,
          scopeRevision: next.scopeRevision,
        });
      },
    );
  }

  private async requireCurrent(scope: TransactionScope, proof: object, revision: number) {
    const current = await this.dialog.current(scope, proof);
    if (current.scopeRevision !== revision) throw new CommunityScopeConflict();
    return current;
  }

  private tenantLock(proof: object): LockKey {
    const { tenantId } = this.dialog.resolve(proof);
    return {
      tenantId,
      rank: 10,
      namespace: 'tenant-authority',
      resourceId: tenantId,
      mode: 'exclusive',
    };
  }
}

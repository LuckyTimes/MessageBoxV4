import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  MessageBoxDialogCommunityOpenResponse,
  MessageBoxDialogRevision,
  type MessageBoxDialogCommunityOpenRequest,
} from '@app/contracts';
import { DialogEmbedFacade } from '#modules/integrations';
import { CommunityOpenAuthority, type PreparedCommunityOpen } from '#modules/media-entrypoints';
import { TransactionRunner } from '#platform/database/transaction-runner';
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
  ) {}

  async execute(
    headers: DialogHeaders,
    input: MessageBoxDialogCommunityOpenRequest,
    signal: AbortSignal,
  ): Promise<MessageBoxDialogCommunityOpenResponse> {
    const proof = await this.dialog.bearer(dialogCredential(headers, 'Bearer'));
    const revision = MessageBoxDialogRevision.safeParse(headers.revision);
    if (!revision.success) throw new CommunityScopeConflict();
    const lock = this.tenantLock(proof);
    const readCurrent = () =>
      this.transactions.run(
        { admission: proof, operationId: randomUUID(), locks: [lock], signal },
        (scope) => this.requireCurrent(scope, proof, revision.data),
      );

    const { subjectId: sourceSubjectId } = await readCurrent();
    const result = await this.authority.withPreparedOpen(
      {
        ...input,
        sourceSubjectId,
        credential: { kind: 'dialog_iframe', proof, scopeRevision: revision.data },
      },
      signal,
      (prepared) => this.open(proof, revision.data, sourceSubjectId, prepared),
    );
    if (result) return result;

    // A competing transition can invalidate the pair during network preparation.
    await readCurrent();
    throw new CommunityTargetUnavailable();
  }

  private open(
    proof: object,
    revision: number,
    sourceSubjectId: string,
    prepared: PreparedCommunityOpen,
  ): Promise<MessageBoxDialogCommunityOpenResponse> {
    return this.transactions.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: prepared.locks,
        signal: prepared.signal,
      },
      async (scope) => {
        const current = await this.requireCurrent(scope, proof, revision);
        if (current.subjectId !== sourceSubjectId) throw new CommunityTargetUnavailable();
        const target = await prepared.findTarget(scope);
        if (!target) throw new CommunityTargetUnavailable();
        const next = await this.dialog.transition(scope, proof, {
          revision,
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

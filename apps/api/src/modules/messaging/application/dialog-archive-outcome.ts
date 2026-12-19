import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  DeletionResourceUnavailableError,
  type DeletionResponse,
} from '../domain/dialog-delete.js';
import {
  archiveCommandLocks,
  DeletionPreviewAuthority,
  DialogDeletionPreview,
} from './dialog-delete.js';
import { DialogSessionRepository } from './dialog-session.repository.js';

@Injectable()
export class DialogArchiveOutcome {
  constructor(
    private readonly authority: DeletionPreviewAuthority,
    private readonly snapshots: DialogDeletionPreview,
    private readonly sessions: DialogSessionRepository,
    private readonly transactions: TransactionRunner,
  ) {}

  async execute(proof: object, id: string, key: string): Promise<DeletionResponse> {
    const subjectId = id.toLowerCase();
    const binding = this.authority.resolve(proof);
    const { tenantId } = binding;
    const discovered = await this.snapshots.discover({ proof, tenantId, subjectId }, 'nowait');
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'dialog-deletion:outcome',
        lockWait: 'nowait',
        locks: archiveCommandLocks(binding, subjectId, key, discovered),
      },
      async (scope) => {
        const authority = await this.authority.authorize(scope, proof, subjectId);
        const current = await this.sessions.load(scope, subjectId);
        if (current === null) throw new DeletionResourceUnavailableError();
        const actorUserId = await this.authority.authorizeSubject(scope, authority, current);
        await this.snapshots.find(scope, subjectId, discovered);
        const saved = await this.sessions.find(scope, { tenantId, actorUserId, clientKey: key });
        if (
          saved?.subjectId !== subjectId ||
          (saved.result.kind !== 'archive' && saved.result.kind !== 'purge') ||
          saved.result.kind !== saved.operation ||
          saved.result.subjectId !== subjectId ||
          saved.resultId !== (saved.result.kind === 'purge' ? saved.result.boundaryId : subjectId)
        )
          throw new DeletionResourceUnavailableError();
        await this.authority.authorizeSubject(scope, authority, current);
        const { archivedAt, version, dialogGeneration } = current.subject;
        return { outcome: saved.result, current: { archivedAt, version, dialogGeneration } };
      },
    );
  }
}

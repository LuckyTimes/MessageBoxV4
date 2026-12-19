import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { archiveCommandLocks, DialogDeletionPreview } from '../application/dialog-delete.js';
import { DialogPurge } from '../application/dialog-deletion-commands.js';
import { DialogPurgeOperation } from '../application/dialog-purge.operation.js';
import { preparePurgeCommand } from '../application/dialog-purge-planning.js';
import { historyReadLocks } from '../application/history-planning.js';
import type { PurgeCommand } from '../domain/dialog-delete.js';

@Injectable()
export class PostgresDialogPurge extends DialogPurge {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly snapshots: DialogDeletionPreview,
    private readonly operation: DialogPurgeOperation,
  ) {
    super();
  }
  async preview(proof: object, id: string): ReturnType<DialogDeletionPreview['execute']> {
    const subjectId = id.toLowerCase();
    const binding = this.snapshots.binding(proof);
    const accounts = await this.snapshots.discover(
      { proof, tenantId: binding.tenantId, subjectId },
      'nowait',
    );
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'dialog-purge:preview',
        lockWait: 'nowait',
        locks: purgeLocks(historyReadLocks(binding.tenantId, subjectId, accounts)),
      },
      (scope) => this.operation.preview(scope, proof, subjectId, accounts),
    );
  }
  async execute(
    headers: LocalMutationHeaders,
    input: PurgeCommand,
  ): ReturnType<DialogPurge['execute']> {
    const command = preparePurgeCommand(input);
    const captured = Object.freeze({ ...headers });
    const accounts = await this.withIntent(captured, (intent) => {
      const binding = this.mutations.resolve(intent);
      return this.snapshots.discover(
        {
          proof: this.mutations.proof(intent),
          tenantId: binding.tenantId,
          subjectId: command.subjectId,
        },
        'nowait',
      );
    });
    return this.withIntent(captured, async (intent) => {
      const proof = this.mutations.proof(intent);
      const binding = this.mutations.resolve(intent);
      const plan = archiveCommandLocks(
        binding,
        command.subjectId,
        command.idempotencyKey,
        accounts,
      );
      const result = await this.transactions.run(
        {
          admission: proof,
          operationId: 'dialog-purge:commit',
          locks: purgeLocks(plan),
          lockWait: 'nowait',
        },
        async (scope: TransactionScope) => {
          const result = await this.operation.execute(scope, proof, command, accounts);
          await this.mutations.revalidate(scope, intent);
          return result;
        },
      );
      return { result, tenantId: binding.tenantId, accounts };
    });
  }
  private async withIntent<T>(headers: LocalMutationHeaders, work: (intent: object) => Promise<T>) {
    const intent = await this.mutations.prepare(headers);
    try {
      return await work(intent);
    } finally {
      this.mutations.finish(intent);
    }
  }
}
function purgeLocks(locks: ReturnType<typeof historyReadLocks>) {
  return locks.map((key) =>
    key.rank === 10 || key.rank === 30 ? { ...key, mode: 'exclusive' as const } : key,
  );
}

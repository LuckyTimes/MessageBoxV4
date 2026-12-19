import { Injectable } from '@nestjs/common';
import type { LocalMutationHeaders } from '#modules/identity';
import { RegisteredInboundRuntime } from './inbound-ingest-runtime.js';
import { DialogArchive, type DialogDeletionPreview } from './dialog-delete.js';
import type { ArchiveCommand, DeletionResponse, PurgeCommand } from '../domain/dialog-delete.js';

export abstract class DialogPurge {
  abstract preview(proof: object, subjectId: string): ReturnType<DialogDeletionPreview['execute']>;
  abstract execute(
    headers: LocalMutationHeaders,
    command: PurgeCommand,
  ): Promise<Readonly<{ result: DeletionResponse; tenantId: string; accounts: readonly string[] }>>;
}
@Injectable()
export class DialogDeletionCommands {
  constructor(
    private readonly archive: DialogArchive,
    readonly purge: DialogPurge,
    private readonly inbound: RegisteredInboundRuntime,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: ArchiveCommand,
    operation: 'archive' | 'purge',
  ): Promise<DeletionResponse> {
    if (operation === 'archive') return this.archive.execute(headers, command);
    const { result, tenantId, accounts } = await this.purge.execute(headers, {
      operation,
      subjectId: command.subjectId,
      idempotencyKey: command.idempotencyKey,
      confirmationVersion: command.deletionVersion,
    });
    if (result.outcome.kind === 'purge')
      await this.inbound.captureCommitted(tenantId, accounts, result.outcome.boundaryId);
    return result;
  }
}

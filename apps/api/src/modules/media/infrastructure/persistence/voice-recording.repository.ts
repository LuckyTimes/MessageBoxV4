import { VoicePreparationRecords } from '../../application/voice-preparation-records.js';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentUnavailableError, type UploadOwner } from '../../domain/attachments.js';
import {
  VoicePreparationConflictError,
  voiceAttempt,
  type VoicePreparationRecord,
} from '../../domain/voice-preparation.js';
import { voicePreparations } from './voice-recording.table.js';

@Injectable()
export class PostgresVoicePreparations extends VoicePreparationRecords {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  private connection(scope: TransactionScope, owner: UploadOwner) {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: owner.subjectId,
      mode: 'exclusive',
    });
    if (binding.tenantId !== owner.tenantId || binding.actorId !== owner.uploaderId)
      throw new AttachmentUnavailableError();
    return this.database.resolve(scope, binding);
  }
  async findKey(
    scope: TransactionScope,
    owner: UploadOwner,
    key: string,
  ): Promise<VoicePreparationRecord | null> {
    const rows = await this.connection(scope, owner)
      .select()
      .from(voicePreparations)
      .where(
        and(
          eq(voicePreparations.tenantId, owner.tenantId),
          eq(voicePreparations.uploaderId, owner.uploaderId),
          eq(voicePreparations.key, key),
        ),
      )
      .limit(1);
    this.connection(scope, owner);
    return rows[0] ?? null;
  }
  async findUpload(
    scope: TransactionScope,
    owner: UploadOwner,
    id: string,
  ): Promise<VoicePreparationRecord | null> {
    const rows = await this.connection(scope, owner)
      .select()
      .from(voicePreparations)
      .where(
        and(
          eq(voicePreparations.tenantId, owner.tenantId),
          eq(voicePreparations.uploaderId, owner.uploaderId),
          eq(voicePreparations.subjectId, owner.subjectId),
          eq(voicePreparations.uploadId, id),
        ),
      )
      .limit(1);
    this.connection(scope, owner);
    return rows[0] ?? null;
  }
  async insert(scope: TransactionScope, row: VoicePreparationRecord): Promise<void> {
    try {
      await this.connection(scope, row).insert(voicePreparations).values(row);
    } catch (error) {
      if (uniqueConflict(error)) throw new VoicePreparationConflictError();
      throw error;
    }
    this.connection(scope, row);
  }
  async replace(
    scope: TransactionScope,
    previous: VoicePreparationRecord,
    next: VoicePreparationRecord,
  ): Promise<void> {
    const changed = await this.connection(scope, previous)
      .update(voicePreparations)
      .set({
        uploadKey: next.uploadKey,
        uploadId: next.uploadId,
        normalizedSha256: next.normalizedSha256,
        normalizedBytes: next.normalizedBytes,
        durationMs: next.durationMs,
        state: next.state,
        attempt: next.attempt,
        provenance: next.provenance,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(voicePreparations.tenantId, previous.tenantId),
          eq(voicePreparations.id, previous.id),
          eq(voicePreparations.contextHash, previous.contextHash),
          eq(voicePreparations.state, previous.state),
          eq(voicePreparations.attempt, previous.attempt),
        ),
      )
      .returning({ id: voicePreparations.id });
    if (changed.length !== 1) throw new VoicePreparationConflictError();
    this.connection(scope, previous);
  }
  async abandon(scope: TransactionScope, subjectId: string): Promise<number> {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    const connection = this.database.resolve(scope, binding);
    const rows = await connection
      .select()
      .from(voicePreparations)
      .where(
        and(
          eq(voicePreparations.tenantId, scope.tenantId),
          eq(voicePreparations.subjectId, subjectId),
          inArray(voicePreparations.state, ['preparing']),
        ),
      );
    for (const row of rows)
      await connection
        .update(voicePreparations)
        .set({
          state: 'failed',
          provenance: [...row.provenance, { ...voiceAttempt(row), state: 'failed' }],
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(voicePreparations.tenantId, scope.tenantId),
            eq(voicePreparations.id, row.id),
            eq(voicePreparations.state, 'preparing'),
          ),
        );
    return rows.length;
  }
}
function uniqueConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if ('code' in error && error.code === '23505') return true;
  return (
    'cause' in error &&
    error.cause instanceof Error &&
    'code' in error.cause &&
    error.cause.code === '23505'
  );
}

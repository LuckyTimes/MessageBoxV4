import { attachmentTimestamp, compareAttachmentTime } from '../../domain/attachment-time.js';
import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentStorage } from '../../application/attachment-storage.js';
import {
  AttachmentAvailabilityFacade,
  type AttachmentAvailabilityTarget,
  type InitializeAttachmentAvailability,
  type CompleteAttachmentAvailability,
} from '../../application/attachment-availability.facade.js';
import {
  blocksAttachment,
  validateAttachmentProvenance,
  type AttachmentAvailabilityMetadata,
  type AttachmentProvenance,
} from '../../domain/attachment-availability.js';
import {
  AttachmentUnavailableError,
  AttachmentConflictError,
  InvalidAttachmentError,
  AttachmentStorageUnavailableError,
  type PrivateAttachmentBytes,
} from '../../domain/attachments.js';
import { attachments } from './attachments.table.js';

function protectionFlags(row: typeof attachments.$inferSelect, p: AttachmentProvenance) {
  return {
    isProtected: row.isProtected || p.protected,
    isViewOnce: row.isViewOnce || p.viewOnce,
    isControl: row.isControl || p.control,
    isTombstone: row.isTombstone || p.tombstone,
  };
}

function currentCutoff(row: typeof attachments.$inferSelect, p: AttachmentProvenance): string {
  const previous = row.cutoffAt ?? p.cutoffAt;
  return compareAttachmentTime(previous, p.cutoffAt) >= 0 ? previous : p.cutoffAt;
}

function contentHash(input: CompleteAttachmentAvailability): string {
  if (
    input.bytes.byteLength < 1 ||
    input.bytes.byteLength > 52428800 ||
    !/^[a-zA-Z0-9:_-]+$/u.test(input.storageKey)
  )
    throw new InvalidAttachmentError();
  return createHash('sha256').update(input.bytes).digest('hex');
}

@Injectable()
export class PostgresAttachmentAvailability extends AttachmentAvailabilityFacade {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly storage: AttachmentStorage,
  ) {
    super();
  }
  private connection(scope: TransactionScope, target: AttachmentAvailabilityTarget) {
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
      resourceId: target.subjectId,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: target.messageId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  private predicate(scope: TransactionScope, target: AttachmentAvailabilityTarget) {
    return and(
      eq(attachments.tenantId, scope.tenantId),
      eq(attachments.id, target.id),
      eq(attachments.subjectId, target.subjectId),
      eq(attachments.messageId, target.messageId),
      eq(attachments.dialogGeneration, target.generation),
    );
  }
  private async row(scope: TransactionScope, target: AttachmentAvailabilityTarget) {
    const rows = await this.connection(scope, target)
      .select()
      .from(attachments)
      .where(this.predicate(scope, target))
      .limit(1);
    this.connection(scope, target);
    const row = rows[0];
    if (!row) throw new AttachmentUnavailableError();
    return row;
  }
  async read(
    scope: TransactionScope,
    target: AttachmentAvailabilityTarget,
  ): Promise<PrivateAttachmentBytes> {
    const metadata = await this.describe(scope, target);
    const row = await this.row(scope, target);
    if (metadata.state !== 'available' || blocksAttachment(metadata.provenance, target.generation))
      throw new AttachmentUnavailableError();
    if (row.storageKey === null || row.storedBytes === null || row.storedSha256 === null)
      throw new AttachmentUnavailableError();
    const bytes = await this.storage.read({
      tenantId: scope.tenantId,
      storageKey: row.storageKey,
      bytes: row.storedBytes,
      sha256: row.storedSha256,
    });
    if (createHash('sha256').update(bytes).digest('hex') !== row.storedSha256)
      throw new AttachmentStorageUnavailableError();
    await this.row(scope, target);
    return Object.freeze({
      id: row.id,
      filename: row.id,
      mime: 'application/octet-stream',
      sha256: row.storedSha256,
      bytes,
    });
  }
  async initialize(
    scope: TransactionScope,
    input: InitializeAttachmentAvailability,
  ): Promise<AttachmentAvailabilityMetadata> {
    validateAttachmentProvenance(input.provenance);
    if (input.target.generation !== input.provenance.generation)
      throw new AttachmentConflictError();
    const row = await this.row(scope, input.target);
    const p = {
      ...input.provenance,
      sourceAt: row.sourceAt ?? input.provenance.sourceAt,
      cutoffAt: currentCutoff(row, input.provenance),
    };
    const protectedFlags = protectionFlags(row, p);
    const blocked =
      Object.values(protectedFlags).some(Boolean) || blocksAttachment(p, input.target.generation);
    await this.connection(scope, input.target)
      .update(attachments)
      .set({
        ...protectedFlags,
        sourceAt: p.sourceAt,
        cutoffAt: p.cutoffAt,
        availabilityState: blocked || input.unsupported ? 'unsupported' : row.availabilityState,
        ...(blocked || input.unsupported ? { retryAt: null } : {}),
      })
      .where(this.predicate(scope, input.target));
    return this.describe(scope, input.target);
  }
  async prepareContent(
    scope: TransactionScope,
    input: CompleteAttachmentAvailability,
  ): Promise<AttachmentAvailabilityMetadata> {
    const metadata = await this.describe(scope, input.target);
    if (
      metadata.jobId !== input.jobId ||
      metadata.state === 'unsupported' ||
      blocksAttachment(metadata.provenance, input.target.generation)
    )
      throw new AttachmentUnavailableError();
    const storageKey = 'descriptor:' + input.target.id + ':' + input.storageKey;
    const sha256 = contentHash(input);
    const row = await this.row(scope, input.target);
    if (row.storageKey !== null && (row.storedSha256 !== sha256 || row.storageKey !== storageKey))
      throw new AttachmentConflictError();
    await this.connection(scope, input.target)
      .update(attachments)
      .set({
        storedBytes: input.bytes.byteLength,
        storedSha256: sha256,
        storageKey,
      })
      .where(this.predicate(scope, input.target));
    return this.describe(scope, input.target);
  }
  async complete(
    scope: TransactionScope,
    input: CompleteAttachmentAvailability,
  ): Promise<AttachmentAvailabilityMetadata> {
    const metadata = await this.describe(scope, input.target);
    if (
      metadata.jobId !== input.jobId ||
      metadata.state === 'unsupported' ||
      blocksAttachment(metadata.provenance, input.target.generation)
    )
      throw new AttachmentUnavailableError();
    const storageKey = 'descriptor:' + input.target.id + ':' + input.storageKey;
    const sha256 = contentHash(input);
    const row = await this.row(scope, input.target);
    if (
      row.storedSha256 !== sha256 ||
      row.storageKey !== storageKey ||
      row.storedBytes !== input.bytes.byteLength
    )
      throw new AttachmentConflictError();
    const stored = {
      tenantId: scope.tenantId,
      storageKey,
      bytes: input.bytes.byteLength,
      sha256,
    };
    await this.storage.write(stored, {
      kind: 'document',
      filename: input.target.id,
      mime: 'application/octet-stream',
      bytes: input.bytes,
    });
    await this.storage.verify(stored);
    await this.connection(scope, input.target)
      .update(attachments)
      .set({
        availabilityState: 'available',
        storedBytes: stored.bytes,
        storedSha256: sha256,
        storageKey,
        retryAt: null,
      })
      .where(this.predicate(scope, input.target));
    return this.describe(scope, input.target);
  }
  async fail(
    scope: TransactionScope,
    input: Readonly<{
      target: AttachmentAvailabilityTarget;
      jobId: string;
      retryAt: string | null;
    }>,
  ): Promise<AttachmentAvailabilityMetadata> {
    const row = await this.row(scope, input.target);
    if (
      row.jobId !== input.jobId ||
      row.availabilityState === 'available' ||
      row.availabilityState === 'unsupported'
    )
      throw new AttachmentConflictError();
    if (input.retryAt !== null && !Number.isFinite(Date.parse(input.retryAt)))
      throw new InvalidAttachmentError();
    await this.connection(scope, input.target)
      .update(attachments)
      .set({ availabilityState: 'failed', retryAt: input.retryAt })
      .where(this.predicate(scope, input.target));
    return this.describe(scope, input.target);
  }
  async describe(
    scope: TransactionScope,
    target: AttachmentAvailabilityTarget,
  ): Promise<AttachmentAvailabilityMetadata> {
    const row = await this.row(scope, target);
    const provenance = {
      generation: row.dialogGeneration,
      sourceAt: row.sourceAt === null ? '' : attachmentTimestamp(row.sourceAt),
      cutoffAt: row.cutoffAt === null ? '' : attachmentTimestamp(row.cutoffAt),
      protected: row.isProtected,
      viewOnce: row.isViewOnce,
      control: row.isControl,
      tombstone: row.isTombstone,
    };
    return Object.freeze({
      id: row.id,
      subjectId: row.subjectId,
      messageId: row.messageId,
      jobId: row.jobId,
      state: row.availabilityState,
      provenance,
      retryAt: row.retryAt === null ? null : new Date(row.retryAt).toISOString(),
      bytes: row.storedBytes,
      sha256: row.storedSha256,
    });
  }
}

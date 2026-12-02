import { boundOutboundAttachment } from './outbound-attachment.query.js';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, inArray } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentRepository } from '../../application/attachment-repository.js';
import {
  assertAttachmentRead,
  AttachmentConflictError,
  AttachmentUnavailableError,
  type AttachmentReadAuthority,
  type UploadLookup,
  type OutboundAttachmentAuthority,
  type BoundOutboundAttachment,
  type UploadMetadata,
  type UploadOwner,
  type UploadState,
} from '../../domain/attachments.js';
import { attachments, attachmentUploads } from './attachments.table.js';

@Injectable()
export class PostgresAttachmentUploads extends AttachmentRepository {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  private connection(scope: TransactionScope, owner: UploadLookup) {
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
    if (binding.actorId !== owner.uploaderId || binding.tenantId !== owner.tenantId)
      throw new AttachmentUnavailableError();
    return this.database.resolve(scope, binding);
  }
  override async boundOutbound(
    scope: TransactionScope,
    authority: OutboundAttachmentAuthority,
    id: string,
  ): Promise<BoundOutboundAttachment> {
    const result = await boundOutboundAttachment(this.connection(scope, authority), authority, id);
    this.connection(scope, authority);
    return result;
  }
  private maintenance(scope: TransactionScope, subjectId: string) {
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
    return this.database.resolve(scope, binding);
  }
  async invalidate(scope: TransactionScope, subjectId: string): Promise<number> {
    const rows = await this.maintenance(scope, subjectId)
      .update(attachmentUploads)
      .set({
        state: 'cleanup',
        messageId: null,
        attachmentId: null,
        associationKey: null,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.subjectId, subjectId),
          inArray(attachmentUploads.state, ['pending', 'uploaded', 'cleanup']),
        ),
      )
      .returning({ id: attachmentUploads.id });
    return rows.length;
  }
  async recoveryRows(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<readonly UploadMetadata[]> {
    return this.maintenance(scope, subjectId)
      .select()
      .from(attachmentUploads)
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.subjectId, subjectId),
          inArray(attachmentUploads.state, ['pending', 'cleanup']),
          isNull(attachmentUploads.messageId),
        ),
      );
  }
  async recoveryState(
    scope: TransactionScope,
    row: UploadMetadata,
    state: 'cleanup' | 'failed',
  ): Promise<void> {
    const changed = await this.maintenance(scope, row.subjectId)
      .update(attachmentUploads)
      .set({ state, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.id, row.id),
          eq(attachmentUploads.subjectId, row.subjectId),
          eq(attachmentUploads.state, row.state),
          isNull(attachmentUploads.messageId),
        ),
      )
      .returning({ id: attachmentUploads.id });
    if (changed.length !== 1) throw new AttachmentConflictError();
  }
  async findKey(
    scope: TransactionScope,
    owner: UploadOwner,
    key: string,
  ): Promise<UploadMetadata | null> {
    const rows = await this.connection(scope, owner)
      .select()
      .from(attachmentUploads)
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.uploaderId, owner.uploaderId),
          eq(attachmentUploads.key, key),
        ),
      )
      .limit(1);
    this.connection(scope, owner);
    return rows[0] ?? null;
  }
  async find(
    scope: TransactionScope,
    owner: UploadLookup,
    id: string,
  ): Promise<UploadMetadata | null> {
    const rows = await this.connection(scope, owner)
      .select()
      .from(attachmentUploads)
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.subjectId, owner.subjectId),
          eq(attachmentUploads.id, id),
        ),
      )
      .limit(1);
    this.connection(scope, owner);
    return rows[0] ?? null;
  }
  async findForDelivery(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    id: string,
  ): Promise<UploadMetadata | null> {
    const binding = authority.messageBinding;
    if (!binding || authority.messageId === null || !authority.attachmentIds.includes(id))
      return this.find(scope, authority, id);
    const [descriptor] = await this.connection(scope, authority)
      .select({ kind: attachments.kind, upload: attachmentUploads })
      .from(attachments)
      .leftJoin(
        attachmentUploads,
        and(
          eq(attachmentUploads.tenantId, attachments.tenantId),
          eq(attachmentUploads.attachmentId, attachments.id),
        ),
      )
      .where(
        and(
          eq(attachments.tenantId, scope.tenantId),
          eq(attachments.id, id),
          eq(attachments.subjectId, authority.subjectId),
          eq(attachments.messageId, authority.messageId),
          eq(attachments.accountId, binding.accountId),
          eq(attachments.conversationId, binding.conversationId),
          eq(attachments.dialogGeneration, authority.generation),
          eq(attachments.isProtected, false),
          eq(attachments.isViewOnce, false),
          eq(attachments.isControl, false),
          eq(attachments.isTombstone, false),
        ),
      );
    this.connection(scope, authority);
    if (!descriptor) throw new AttachmentUnavailableError();
    const { upload } = descriptor;
    if (!upload) return null;
    if (
      upload.subjectId !== authority.subjectId ||
      upload.sessionId !== binding.sessionId ||
      upload.kind !== descriptor.kind ||
      upload.state !== 'uploaded'
    )
      throw new AttachmentUnavailableError();
    assertAttachmentRead(upload, authority);
    return upload;
  }
  async insert(scope: TransactionScope, row: UploadMetadata): Promise<void> {
    await this.connection(scope, row).insert(attachmentUploads).values(row);
    this.connection(scope, row);
  }
  async transition(
    scope: TransactionScope,
    row: UploadMetadata,
    state: UploadState,
  ): Promise<void> {
    const changed = await this.connection(scope, row)
      .update(attachmentUploads)
      .set({ state, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.id, row.id),
          eq(attachmentUploads.state, row.state),
          isNull(attachmentUploads.messageId),
        ),
      )
      .returning({ id: attachmentUploads.id });
    this.connection(scope, row);
    if (changed.length !== 1) throw new AttachmentConflictError();
  }
  async associate(
    scope: TransactionScope,
    row: UploadMetadata,
    target: Readonly<{
      messageId: string;
      attachmentId: string;
      key: string;
    }>,
  ): Promise<void> {
    const current = await this.find(scope, row, row.id);
    if (!current) throw new AttachmentUnavailableError();
    if (current.messageId !== null) {
      const rows = await this.connection(scope, row)
        .select({ key: attachmentUploads.associationKey })
        .from(attachmentUploads)
        .where(
          and(eq(attachmentUploads.tenantId, scope.tenantId), eq(attachmentUploads.id, row.id)),
        )
        .limit(1);
      if (
        current.messageId !== target.messageId ||
        current.attachmentId !== target.attachmentId ||
        rows[0]?.key !== target.key
      )
        throw new AttachmentConflictError();
      return;
    }
    const changed = await this.connection(scope, row)
      .update(attachmentUploads)
      .set({
        messageId: target.messageId,
        attachmentId: target.attachmentId,
        associationKey: target.key,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(attachmentUploads.tenantId, scope.tenantId),
          eq(attachmentUploads.id, row.id),
          eq(attachmentUploads.state, 'uploaded'),
          isNull(attachmentUploads.messageId),
        ),
      )
      .returning({ id: attachmentUploads.id });
    this.connection(scope, row);
    if (changed.length !== 1) throw new AttachmentConflictError();
  }
}

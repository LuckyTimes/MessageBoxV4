import { and, eq } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import {
  AttachmentUnavailableError,
  type OutboundAttachmentAuthority,
  type BoundOutboundAttachment,
  type UploadMetadata,
} from '../../domain/attachments.js';
import { attachments, attachmentUploads } from './attachments.table.js';
import { voicePreparations } from './voice-recording.table.js';
export async function boundOutboundAttachment(
  db: DatabaseConnection,
  authority: OutboundAttachmentAuthority,
  id: string,
): Promise<BoundOutboundAttachment> {
  if (!authority.attachmentIds.includes(id) || authority.messageId === null)
    throw new AttachmentUnavailableError();
  const [descriptor] = await db
    .select({ id: attachments.id, kind: attachments.kind })
    .from(attachments)
    .where(
      and(
        eq(attachments.id, id),
        eq(attachments.tenantId, authority.tenantId),
        eq(attachments.subjectId, authority.subjectId),
        eq(attachments.messageId, authority.messageId),
        eq(attachments.accountId, authority.accountId),
        eq(attachments.conversationId, authority.conversationId),
        eq(attachments.dialogGeneration, authority.generation),
        eq(attachments.isProtected, false),
        eq(attachments.isViewOnce, false),
        eq(attachments.isControl, false),
        eq(attachments.isTombstone, false),
      ),
    );
  if (!descriptor) throw new AttachmentUnavailableError();
  const [upload] = await db
    .select()
    .from(attachmentUploads)
    .where(
      and(
        eq(attachmentUploads.tenantId, authority.tenantId),
        eq(attachmentUploads.subjectId, authority.subjectId),
        eq(attachmentUploads.uploaderId, authority.uploaderId),
        eq(attachmentUploads.generation, authority.generation),
        eq(attachmentUploads.sessionId, authority.sessionId),
        eq(attachmentUploads.assignmentVersion, authority.assignmentVersion),
        eq(attachmentUploads.messageId, authority.messageId),
        eq(attachmentUploads.attachmentId, id),
        eq(attachmentUploads.state, 'uploaded'),
      ),
    );
  if (upload?.kind !== descriptor.kind) throw new AttachmentUnavailableError();
  return {
    upload,
    durationSeconds: upload.kind === 'document' ? null : await voiceDuration(db, authority, upload),
  };
}
async function voiceDuration(
  db: DatabaseConnection,
  authority: OutboundAttachmentAuthority,
  upload: UploadMetadata,
): Promise<number> {
  const [voice] = await db
    .select()
    .from(voicePreparations)
    .where(
      and(
        eq(voicePreparations.tenantId, authority.tenantId),
        eq(voicePreparations.uploaderId, authority.uploaderId),
        eq(voicePreparations.uploadId, upload.id),
        eq(voicePreparations.subjectId, authority.subjectId),
        eq(voicePreparations.sessionId, authority.sessionId),
        eq(voicePreparations.generation, authority.generation),
        eq(voicePreparations.assignmentVersion, authority.assignmentVersion),
        eq(voicePreparations.accountId, authority.accountId),
        eq(voicePreparations.conversationId, authority.conversationId),
        eq(voicePreparations.accountGeneration, authority.accountGeneration),
        eq(voicePreparations.provider, authority.provider),
        eq(voicePreparations.normalizedSha256, upload.sha256),
        eq(voicePreparations.normalizedBytes, upload.bytes),
        eq(voicePreparations.state, 'prepared'),
      ),
    );
  if (!voice?.durationMs) throw new AttachmentUnavailableError();
  return voice.durationMs / 1000;
}

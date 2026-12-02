import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AttachmentsFacade } from '#modules/media';
import type { DispatchPayload } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { outgoingCanonicalRequest } from '../domain/outgoing-command.js';
import type { OutboundWorkerRows } from './outbound-worker.repository.js';
@Injectable()
export class OutboundWorkerPayload {
  constructor(private readonly media: AttachmentsFacade) {}
  async prepare(scope: TransactionScope, rows: OutboundWorkerRows): Promise<DispatchPayload> {
    const attachmentId = rows.attachmentIds[0];
    if (attachmentId === undefined) {
      requireWorkerPayload(rows, []);
      if (rows.text === null) throw new DatabaseUnavailableError();
      return Object.freeze({ operation: 'message.text', text: rows.text });
    }
    const prepared = await this.media.describeOutbound(
      scope,
      {
        tenantId: rows.seed.tenantId,
        uploaderId: rows.seed.actorId,
        subjectId: rows.seed.subjectId,
        generation: rows.dialogGeneration,
        messageId: rows.seed.messageId,
        attachmentIds: rows.attachmentIds,
        sessionId: rows.sessionId,
        assignmentVersion: rows.assignmentVersion,
        accountId: rows.seed.accountId,
        conversationId: rows.conversationId,
        accountGeneration: rows.accountGeneration,
        provider: rows.provider,
      },
      attachmentId,
    );
    requireWorkerPayload(rows, [prepared.uploadId]);
    return Object.freeze({
      operation: prepared.kind === 'voice' ? 'message.voice' : 'message.document',
      text: rows.text,
      attachmentId: prepared.uploadId,
      messageAttachmentId: prepared.attachmentId,
      sha256: prepared.sha256,
      bytes: prepared.bytes,
      durationSeconds: prepared.durationSeconds,
      mimeType: prepared.mimeType,
    });
  }
}
export function requireWorkerPayload(
  rows: OutboundWorkerRows,
  attachmentIds: readonly string[],
): void {
  const canonical = outgoingCanonicalRequest(
    { tenantId: rows.seed.tenantId, actorUserId: rows.seed.actorId },
    {
      subjectId: rows.seed.subjectId,
      accountId: rows.seed.accountId,
      conversationId: rows.conversationId,
      sessionId: rows.sessionId,
      expectedVersion: rows.subjectVersion,
      expectedAssignmentVersion: rows.assignmentVersion,
      dialogGeneration: rows.dialogGeneration,
      idempotencyKey: rows.commandKey,
      text: rows.text,
      attachmentIds,
      consent: rows.consent,
    },
  );
  if (createHash('sha256').update(canonical).digest('hex') !== rows.requestHash)
    throw new DatabaseUnavailableError();
}

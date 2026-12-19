import { z } from 'zod';
import { MessageBoxProvider } from './capabilities.js';
import {
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
  MessageBoxSubjectVersion,
  MessageBoxUuid,
} from './ids.js';

import { MessageBoxSessionCommandRequest } from './dialog-sessions.js';
import { MessageBoxDeliveryOriginalKeyHeader } from './delivery-recovery.js';

const deletionVersion = z.string().regex(/^[0-9a-f]{64}$/u);

export const MessageBoxDeletionPreviewParams = z.strictObject({ id: MessageBoxUuid });
export const MessageBoxDeletionPreviewQuery = z.strictObject({
  operation: z.enum(['archive', 'purge']).optional(),
});
export const MessageBoxDeletionOriginalKeyHeader = MessageBoxDeliveryOriginalKeyHeader;
export type MessageBoxDeletionOriginalKeyHeader = z.infer<
  typeof MessageBoxDeletionOriginalKeyHeader
>;

export const MessageBoxDeletionPreviewResponse = z.strictObject({
  subject_id: MessageBoxUuid,
  subject_version: MessageBoxSubjectVersion,
  assignment_version: MessageBoxAssignmentVersion,
  dialog_generation: MessageBoxDialogGeneration,
  deletion_version: deletionVersion,
  archived: z.boolean(),
  active_session_id: MessageBoxUuid.nullable(),
  contact_preserved: z.literal(true),
  channels: z.array(
    z.strictObject({
      account_id: MessageBoxUuid,
      conversation_id: MessageBoxUuid,
      platform: MessageBoxProvider,
      label: z.string().nullable(),
    }),
  ),
  available_operations: z.array(z.enum(['archive', 'purge'])),
});
export type MessageBoxDeletionPreviewResponse = z.infer<typeof MessageBoxDeletionPreviewResponse>;

export const MessageBoxDeletionCommandRequest = z.strictObject({
  operation: z.enum(['archive', 'purge']),
  idempotency_key: MessageBoxSessionCommandRequest.shape.idempotency_key,
  deletion_version: deletionVersion,
});
export type MessageBoxDeletionCommandRequest = z.infer<typeof MessageBoxDeletionCommandRequest>;

const deletionOutcome = {
  subject_id: MessageBoxUuid,
  applied_subject_version: MessageBoxSubjectVersion,
  applied_dialog_generation: MessageBoxDialogGeneration,
  send_reconciliation_required: z.boolean(),
};

export const MessageBoxDeletionCommandResponse = z.strictObject({
  outcome: z.discriminatedUnion('operation', [
    z.strictObject({
      ...deletionOutcome,
      operation: z.literal('archive'),
      cleanup: z.literal('not_required'),
    }),
    z.strictObject({
      ...deletionOutcome,
      operation: z.literal('purge'),
      cleanup: z.enum(['pending', 'not_required']),
    }),
  ]),
  current: z.strictObject({
    archived: z.boolean(),
    subject_version: MessageBoxSubjectVersion,
    dialog_generation: MessageBoxDialogGeneration,
  }),
});
export type MessageBoxDeletionCommandResponse = z.infer<typeof MessageBoxDeletionCommandResponse>;

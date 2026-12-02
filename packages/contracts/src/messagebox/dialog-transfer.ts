import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
} from './ids.js';
import {
  MessageBoxSessionCommandRequest,
  MessageBoxSessionStateResponse,
} from './dialog-sessions.js';

export const MessageBoxTransferParams = z.strictObject({ id: MessageBoxUuid });
export const MessageBoxTransferQuery = z.strictObject({});
export const MessageBoxTransferRequest = z.strictObject({
  idempotency_key: MessageBoxSessionCommandRequest.shape.idempotency_key,
  expected_version: MessageBoxSubjectVersion,
  expected_assignment_version: MessageBoxAssignmentVersion,
  dialog_generation: MessageBoxDialogGeneration,
  target_group_id: MessageBoxUuid,
});
export const MessageBoxChannelConsentRequest = z.strictObject({
  idempotency_key: MessageBoxSessionCommandRequest.shape.idempotency_key,
  expected_assignment_version: MessageBoxAssignmentVersion,
  dialog_generation: MessageBoxDialogGeneration,
  session_id: MessageBoxUuid,
  conversation_id: MessageBoxUuid,
  account_id: MessageBoxUuid,
});
export const MessageBoxChannelConsentResponse = z.strictObject({
  consent_id: MessageBoxUuid,
  consent_version: z.int().min(1).max(Number.MAX_SAFE_INTEGER),
  assignment_version: MessageBoxAssignmentVersion,
  account_id: MessageBoxUuid,
});
export const MessageBoxTransferStateResponse = z.strictObject({
  current: MessageBoxSessionStateResponse,
  requires_ack: z.boolean(),
  targets: z.array(z.strictObject({ id: MessageBoxUuid, name: z.string() })),
  candidates: z.array(
    z.strictObject({
      conversation_id: MessageBoxUuid,
      account_id: MessageBoxUuid,
      is_original: z.boolean(),
    }),
  ),
});
export const MessageBoxTransferResponse = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('access_revoked') }),
  z.strictObject({
    status: z.literal('transferred'),
    outcome: z.strictObject({ subject_id: MessageBoxUuid, version: MessageBoxSubjectVersion }),
    current: MessageBoxSessionStateResponse,
  }),
]);
export type MessageBoxTransferRequest = z.infer<typeof MessageBoxTransferRequest>;
export type MessageBoxChannelConsentRequest = z.infer<typeof MessageBoxChannelConsentRequest>;
export type MessageBoxChannelConsentResponse = z.infer<typeof MessageBoxChannelConsentResponse>;
export type MessageBoxTransferStateResponse = z.infer<typeof MessageBoxTransferStateResponse>;
export type MessageBoxTransferResponse = z.infer<typeof MessageBoxTransferResponse>;

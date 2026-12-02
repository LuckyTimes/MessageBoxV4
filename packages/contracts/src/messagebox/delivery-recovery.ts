import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
} from './ids.js';

const retryKey = z.string().refine((value) => {
  if (!value.isWellFormed() || value.includes('\0')) return false;
  const bytes = Array.from(value).reduce((count, character) => {
    const point = character.codePointAt(0) ?? 0;
    return count + (point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4);
  }, 0);
  return bytes >= 8 && bytes <= 128;
});
export const MessageBoxDeliveryParams = z.strictObject({ messageId: MessageBoxUuid });
export type MessageBoxDeliveryParams = z.infer<typeof MessageBoxDeliveryParams>;
export const MessageBoxDeliveryQuery = z.strictObject({});
export type MessageBoxDeliveryQuery = z.infer<typeof MessageBoxDeliveryQuery>;
const lookupId = MessageBoxUuid.transform((id) => id.toLowerCase());
const lookupVersion = z
  .string()
  .regex(/^(?:0|[1-9][0-9]{0,15})$/u)
  .transform(Number);
export const MessageBoxDeliveryOriginalOutcomeQuery = z.strictObject({
  subject_id: lookupId,
  account_id: lookupId,
  conversation_id: lookupId,
  session_id: lookupId,
  expected_version: lookupVersion.pipe(MessageBoxSubjectVersion),
  expected_assignment_version: lookupVersion.pipe(MessageBoxAssignmentVersion),
  dialog_generation: lookupVersion.pipe(MessageBoxDialogGeneration),
});
export type MessageBoxDeliveryOriginalOutcomeQuery = z.infer<
  typeof MessageBoxDeliveryOriginalOutcomeQuery
>;

export const MessageBoxDeliveryOriginalKeyHeader = z
  .string()
  .min(11)
  .max(171)
  .regex(/^[A-Za-z0-9_-]+$/u);
export type MessageBoxDeliveryOriginalKeyHeader = z.infer<
  typeof MessageBoxDeliveryOriginalKeyHeader
>;

export const MessageBoxDeliveryRetryRequest = z
  .strictObject({
    subject_id: MessageBoxUuid,
    account_id: MessageBoxUuid,
    conversation_id: MessageBoxUuid,
    session_id: MessageBoxUuid,
    expected_version: MessageBoxSubjectVersion,
    expected_assignment_version: MessageBoxAssignmentVersion,
    dialog_generation: MessageBoxDialogGeneration,
    expected_attempt_id: MessageBoxUuid,
    idempotency_key: retryKey,
    consent_id: MessageBoxUuid.optional(),
    consent_version: z.int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  })
  .refine((value) => (value.consent_id === undefined) === (value.consent_version === undefined));
export type MessageBoxDeliveryRetryRequest = z.infer<typeof MessageBoxDeliveryRetryRequest>;

const deliveryStatus = z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']);
export const MessageBoxDeliveryRetryDenial = z.enum([
  'not_retryable',
  'ownership_changed',
  'stale_context',
  'channel_unavailable',
  'policy_denied',
  'evidence_unavailable',
]);
export type MessageBoxDeliveryRetryDenial = z.infer<typeof MessageBoxDeliveryRetryDenial>;
const deliveryFields = {
  message_id: MessageBoxUuid,
  initial_attempt_id: MessageBoxUuid,
  current_attempt_id: MessageBoxUuid,
  status: deliveryStatus,
  current_attempt_status: deliveryStatus,
  retryable: z.boolean(),
  retry_eligible: z.boolean(),
  retry_denial: MessageBoxDeliveryRetryDenial.nullable(),
  delivery_note: z.enum(['delivery_unsupported', 'delivery_unverified']).nullable(),
  conflict: z.boolean(),
};
function coherentEligibility(value: {
  readonly status: string;
  readonly current_attempt_status: string;
  readonly retryable: boolean;
  readonly retry_eligible: boolean;
  readonly retry_denial: string | null;
  readonly conflict: boolean;
}): boolean {
  if (value.retry_eligible !== (value.retry_denial === null)) return false;
  if (value.retry_eligible && !value.retryable) return false;
  return (
    !value.retryable ||
    (value.status === 'failed' && value.current_attempt_status === 'failed' && !value.conflict)
  );
}
export const MessageBoxDeliveryResponse = z
  .strictObject(deliveryFields)
  .refine(coherentEligibility);
export type MessageBoxDeliveryResponse = z.infer<typeof MessageBoxDeliveryResponse>;
export const MessageBoxDeliveryRetryResponse = z
  .strictObject({
    ...deliveryFields,
    intent_id: MessageBoxUuid,
    retry_attempt_id: MessageBoxUuid,
  })
  .refine(coherentEligibility);
export type MessageBoxDeliveryRetryResponse = z.infer<typeof MessageBoxDeliveryRetryResponse>;

import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
} from './ids.js';

const outgoingKey = z.string().refine((value) => {
  if (!value.isWellFormed() || value.includes('\0')) return false;
  const bytes = Array.from(value).reduce((count, character) => {
    const point = character.codePointAt(0) ?? 0;
    return count + (point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4);
  }, 0);
  return bytes >= 8 && bytes <= 128;
});
const outgoingText = z
  .string()
  .refine(
    (value) => value.isWellFormed() && !value.includes('\0') && Array.from(value).length <= 65536,
  );

export const MessageBoxOutgoingCommandRequest = z
  .strictObject({
    subject_id: MessageBoxUuid,
    account_id: MessageBoxUuid,
    conversation_id: MessageBoxUuid,
    session_id: MessageBoxUuid,
    expected_version: MessageBoxSubjectVersion,
    expected_assignment_version: MessageBoxAssignmentVersion,
    dialog_generation: MessageBoxDialogGeneration,
    idempotency_key: outgoingKey,
    text: outgoingText.nullable().default(null),
    attachment_ids: z.array(MessageBoxUuid).max(1).default([]),
    consent_id: MessageBoxUuid.optional(),
    consent_version: z.int().positive().optional(),
  })
  .refine((value) => (value.consent_id === undefined) === (value.consent_version === undefined));
export type MessageBoxOutgoingCommandRequest = z.infer<typeof MessageBoxOutgoingCommandRequest>;

export const MessageBoxOutgoingCommandQuery = z.strictObject({});
export const MessageBoxOutgoingCommandResponse = z.strictObject({
  intent_id: MessageBoxUuid,
  message_id: MessageBoxUuid,
  initial_attempt_id: MessageBoxUuid,
  current_attempt_id: MessageBoxUuid,
  status: z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']),
});
export type MessageBoxOutgoingCommandResponse = z.infer<typeof MessageBoxOutgoingCommandResponse>;

const queryVersion = z
  .string()
  .regex(/^(?:0|[1-9][0-9]{0,15})$/u)
  .transform(Number);
export const MessageBoxScopedOutboundPolicyQuery = z
  .strictObject({
    subject_id: MessageBoxUuid,
    account_id: MessageBoxUuid,
    conversation_id: MessageBoxUuid,
    session_id: MessageBoxUuid,
    expected_version: queryVersion.pipe(MessageBoxSubjectVersion),
    expected_assignment_version: queryVersion.pipe(MessageBoxAssignmentVersion),
    dialog_generation: queryVersion.pipe(MessageBoxDialogGeneration),
    consent_id: MessageBoxUuid.optional(),
    consent_version: queryVersion.pipe(z.int().positive()).optional(),
  })
  .refine((value) => (value.consent_id === undefined) === (value.consent_version === undefined));
export type MessageBoxScopedOutboundPolicyQuery = z.infer<
  typeof MessageBoxScopedOutboundPolicyQuery
>;

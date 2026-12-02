import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
} from './ids.js';
import {
  MessageBoxContactPhones,
  MessageBoxCreateContactRequest,
  MessageBoxContactResponse,
} from './contacts.js';
import {
  MessageBoxSessionCommandRequest,
  MessageBoxSessionStateResponse,
} from './dialog-sessions.js';

export const MessageBoxContactBindingParams = z.strictObject({ conversationId: MessageBoxUuid });
export const MessageBoxContactBindingRequest = z.strictObject({
  source_subject_id: MessageBoxUuid,
  account_id: MessageBoxUuid,
  expected_source_version: MessageBoxSubjectVersion,
  expected_source_assignment_version: MessageBoxAssignmentVersion,
  expected_source_generation: MessageBoxDialogGeneration,
  idempotency_key: MessageBoxSessionCommandRequest.shape.idempotency_key,
  target: z.discriminatedUnion('kind', [
    z.strictObject({
      kind: z.literal('existing'),
      contact_id: MessageBoxUuid,
      expected_version: MessageBoxSubjectVersion,
      expected_assignment_version: MessageBoxAssignmentVersion,
      expected_generation: MessageBoxDialogGeneration,
    }),
    z.strictObject({
      kind: z.literal('new'),
      display_name: MessageBoxCreateContactRequest.shape.display_name,
      phones: MessageBoxContactPhones,
    }),
  ]),
});
export const MessageBoxContactBindingResponse = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('access_revoked') }),
  z.strictObject({
    status: z.literal('bound'),
    outcome: z.strictObject({
      conversation_id: MessageBoxUuid,
      target_subject_id: MessageBoxUuid,
      target_version: MessageBoxSubjectVersion,
    }),
    current: MessageBoxSessionStateResponse,
    contact: MessageBoxContactResponse.pick({ id: true, display_name: true, phones: true })
      .extend({ subject_version: MessageBoxSubjectVersion })
      .strict(),
  }),
]);
export type MessageBoxContactBindingRequest = z.infer<typeof MessageBoxContactBindingRequest>;
export type MessageBoxContactBindingResponse = z.infer<typeof MessageBoxContactBindingResponse>;

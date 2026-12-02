import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
} from './ids.js';
import { MessageBoxContactIdentity, MessageBoxContactPhones } from './contacts.js';

export const MessageBoxContactDetailsParams = z.strictObject({
  id: MessageBoxUuid.transform((id) => id.toLowerCase()),
});
export type MessageBoxContactDetailsParams = z.infer<typeof MessageBoxContactDetailsParams>;
export const MessageBoxContactDetailsQuery = z.strictObject({});
export type MessageBoxContactDetailsQuery = z.infer<typeof MessageBoxContactDetailsQuery>;
export const MessageBoxContactConversation = z.strictObject({
  id: MessageBoxUuid,
  account_id: MessageBoxUuid,
  external_conversation_id: z.string(),
  kind: z.enum(['direct', 'group', 'channel', 'unknown']),
  identity: MessageBoxContactIdentity.strict(),
});
export type MessageBoxContactConversation = z.infer<typeof MessageBoxContactConversation>;
export const MessageBoxContactResponsibility = z
  .union([
    z.strictObject({ state: z.literal('none') }),
    z.strictObject({
      state: z.literal('active'),
      session_id: MessageBoxUuid,
      owner_user_id: MessageBoxUuid,
      group_id: MessageBoxUuid,
    }),
  ])
  .nullable();
export type MessageBoxContactResponsibility = z.infer<typeof MessageBoxContactResponsibility>;
export const MessageBoxContactDetailsResponse = z.strictObject({
  id: MessageBoxUuid,
  display_name: z.string(),
  phones: MessageBoxContactPhones,
  current_group_id: MessageBoxUuid.nullable(),
  subject_version: MessageBoxSubjectVersion,
  assignment_version: MessageBoxAssignmentVersion,
  dialog_generation: MessageBoxDialogGeneration,
  conversations: z.array(MessageBoxContactConversation),
  responsibility: MessageBoxContactResponsibility,
  history_visibility: z.strictObject({
    policy: z.literal('current-and-historical-v1'),
    rule: z.literal('current-subject-and-historical-groups'),
  }),
});
export type MessageBoxContactDetailsResponse = z.infer<typeof MessageBoxContactDetailsResponse>;

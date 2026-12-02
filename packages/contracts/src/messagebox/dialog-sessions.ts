import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
} from './ids.js';

export const MessageBoxSessionCommandRequest = z
  .strictObject({
    action: z.enum(['start', 'takeover', 'close']),
    idempotency_key: z.string().refine((value) => {
      if (!value.isWellFormed()) return false;
      const bytes = Array.from(value).reduce((count, character) => {
        const point = character.codePointAt(0) ?? 0;
        return count + (point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4);
      }, 0);
      return bytes >= 8 && bytes <= 128;
    }),
    expected_version: MessageBoxSubjectVersion,
    dialog_generation: MessageBoxDialogGeneration,
    expected_assignment_version: MessageBoxAssignmentVersion.optional(),
    session_id: MessageBoxUuid.optional(),
    group_id: MessageBoxUuid.optional(),
    resume_archived: z.literal(true).optional(),
  })
  .refine(
    (command) =>
      command.resume_archived === undefined ||
      (command.action === 'start' && command.expected_assignment_version !== undefined),
    {
      path: ['resume_archived'],
      message: 'Archive confirmation requires start and an assignment version.',
    },
  );
export type MessageBoxSessionCommandRequest = z.infer<typeof MessageBoxSessionCommandRequest>;

export const MessageBoxSessionParams = z.strictObject({ id: MessageBoxUuid });
export const MessageBoxSessionQuery = z.strictObject({});
export const MessageBoxSessionStateResponse = z.strictObject({
  subject_id: MessageBoxUuid,
  subject_version: MessageBoxSubjectVersion,
  assignment_version: MessageBoxAssignmentVersion,
  dialog_generation: MessageBoxDialogGeneration,
  current_group_id: MessageBoxUuid.nullable(),
  claim_group_ids: z.array(MessageBoxUuid),
  responsibility: z
    .discriminatedUnion('state', [
      z.strictObject({ state: z.literal('none') }),
      z.strictObject({
        state: z.literal('active'),
        session_id: MessageBoxUuid,
        owner_user_id: MessageBoxUuid,
        group_id: MessageBoxUuid,
      }),
    ])
    .nullable(),
});
export const MessageBoxSessionCommandResponse = z.strictObject({
  outcome: z.strictObject({ subject_id: MessageBoxUuid, version: MessageBoxSubjectVersion }),
  current: MessageBoxSessionStateResponse,
});

export type MessageBoxSessionStateResponse = z.infer<typeof MessageBoxSessionStateResponse>;
export type MessageBoxSessionCommandResponse = z.infer<typeof MessageBoxSessionCommandResponse>;

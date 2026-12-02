import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
import {
  MessageBoxContactConversation,
  MessageBoxContactResponsibility,
} from './contact-details.js';

const canonicalId = MessageBoxUuid.transform((id) => id.toLowerCase());
const groupFilter = z
  .string()
  .default('')
  .transform((value, context) => {
    if (value === '') return [];
    const parsed = z.array(canonicalId).safeParse(value.split(','));
    if (!parsed.success) {
      context.addIssue({ code: 'custom', message: 'Invalid group filter' });
      return z.NEVER;
    }
    return [...new Set(parsed.data)].sort();
  });
export const MessageBoxDialogListQuery = z.strictObject({
  mode: z.enum(['all', 'queue', 'mine']).default('all'),
  group_ids: groupFilter,
  account_id: canonicalId.optional(),
  q: z.string().default(''),
  cursor: z.string().optional(),
});
export type MessageBoxDialogListQuery = z.infer<typeof MessageBoxDialogListQuery>;
export const MessageBoxDialogPreview = z.strictObject({
  id: MessageBoxUuid,
  occurred_at: z.string(),
  text: z.string().nullable(),
  // Recorded descriptor references only; not bytes availability or delivery authority.
  has_attachments: z.boolean().optional(),
});
export const MessageBoxDialogResponse = z.strictObject({
  id: MessageBoxUuid,
  kind: z.enum(['contact', 'conversation']),
  display_name: z.string(),
  current_group_id: MessageBoxUuid.nullable(),
  claim_group_ids: z.array(MessageBoxUuid),
  conversations: z.array(MessageBoxContactConversation),
  responsibility: MessageBoxContactResponsibility,
  preview: MessageBoxDialogPreview.nullable(),
  unassigned_count: z.int().nonnegative(),
  unread_count: z.int().nonnegative(),
});
export type MessageBoxDialogResponse = z.infer<typeof MessageBoxDialogResponse>;
export const MessageBoxDialogListResponse = z.strictObject({
  items: z.array(MessageBoxDialogResponse),
  next_cursor: z.string().nullable(),
});
export type MessageBoxDialogListResponse = z.infer<typeof MessageBoxDialogListResponse>;

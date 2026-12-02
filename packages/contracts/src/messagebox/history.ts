import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
import { MessageBoxProviderReadReceipt } from './message-reads.js';

const canonicalId = MessageBoxUuid.transform((id) => id.toLowerCase());
const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const MessageBoxHistoryTimestamp = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$/u);
export type MessageBoxHistoryTimestamp = z.infer<typeof MessageBoxHistoryTimestamp>;
export const MessageBoxHistoryParams = z.strictObject({ subjectId: canonicalId });
export type MessageBoxHistoryParams = z.infer<typeof MessageBoxHistoryParams>;
export const MessageBoxHistoryQuery = z
  .strictObject({
    messenger: z.enum(['telegram', 'whatsapp', 'max']).optional(),
    cursor: z.string().min(1).max(4096).optional(),
    direction: z.enum(['older', 'newer']).optional(),
    include_calls: z.literal('1').optional(),
  })
  .refine((query) => (query.cursor === undefined) === (query.direction === undefined), {
    message: 'Cursor and direction must be supplied together',
  });
export type MessageBoxHistoryQuery = z.infer<typeof MessageBoxHistoryQuery>;
export const MessageBoxHistoryOrderKey = z.tuple([
  MessageBoxHistoryTimestamp,
  MessageBoxHistoryTimestamp,
  z.union([MessageBoxUuid, z.literal('')]),
  z.enum(['0', '1', '2']),
  z
    .string()
    .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(?::start|:end)?$/u),
]);
export type MessageBoxHistoryOrderKey = z.infer<typeof MessageBoxHistoryOrderKey>;
export const MessageBoxHistoryAuthor = z.strictObject({
  kind: z.enum(['user', 'peer', 'external_account', 'unknown']),
  user_id: MessageBoxUuid.nullable(),
  display_name: z.string().nullable(),
});
export type MessageBoxHistoryAuthor = z.infer<typeof MessageBoxHistoryAuthor>;
export const MessageBoxHistorySender = z.strictObject({
  external_peer_id: z.string(),
  username: z.string().nullable(),
  phone: z.string().nullable(),
});
export type MessageBoxHistorySender = z.infer<typeof MessageBoxHistorySender>;
function codePointLength(value: string): number {
  const points = value[Symbol.iterator]();
  let length = 0;
  while (!points.next().done) length += 1;
  return length;
}
function storedText(maximum: number, nonempty = true) {
  return z
    .string()
    .refine(
      (value) =>
        value.isWellFormed() &&
        !value.includes('\0') &&
        codePointLength(value) <= maximum &&
        (!nonempty || value.length > 0),
    );
}
const contentBase = z.object({ text: z.string().nullable() });
export const MessageBoxHistoryContent = z.union([
  contentBase.extend({ kind: z.enum(['text', 'attachments', 'unsupported']) }),
  contentBase.extend({
    kind: z.literal('poll'),
    question: storedText(4096),
    options: z.array(storedText(1024)).min(1).max(256),
    selectable_options_count: z.int().min(0).max(256).optional(),
  }),
  contentBase.extend({
    kind: z.literal('contacts'),
    items: z
      .array(
        z.object({
          display_name: storedText(1024, false),
          vcard: storedText(65536),
        }),
      )
      .min(1)
      .max(100),
  }),
  contentBase.extend({
    kind: z.literal('location'),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    name: storedText(1024, false).nullable().optional(),
    address: storedText(4096, false).nullable().optional(),
  }),
]);
export type MessageBoxHistoryContent = z.infer<typeof MessageBoxHistoryContent>;
export const MessageBoxHistoryAttachment = z.strictObject({
  id: MessageBoxUuid,
  kind: z.enum(['document', 'voice', 'image', 'video', 'audio', 'sticker', 'unsupported']),
});
export type MessageBoxHistoryAttachment = z.infer<typeof MessageBoxHistoryAttachment>;
export const MessageBoxHistoryMessage = z.strictObject({
  kind: z.literal('message'),
  id: MessageBoxUuid,
  order_key: MessageBoxHistoryOrderKey,
  occurred_at: MessageBoxHistoryTimestamp,
  session_id: MessageBoxUuid.nullable(),
  conversation_id: MessageBoxUuid,
  external_message_id: z.string().nullable(),
  source: z.enum(['local', 'live', 'history', 'unknown']),
  conversation_kind: z.enum(['direct', 'group', 'channel', 'unknown']),
  account: z.strictObject({
    id: MessageBoxUuid,
    messenger: z.enum(['telegram', 'whatsapp', 'max']),
    name: z.string(),
  }),
  direction: z.enum(['inbound', 'outbound']),
  author: MessageBoxHistoryAuthor,
  sender: MessageBoxHistorySender.nullable(),
  status: z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']).nullable(),
  provider_read: MessageBoxProviderReadReceipt.nullable(),
  content: MessageBoxHistoryContent,
  // Recorded references only; bytes and download permission have separate owners.
  attachments: z.array(MessageBoxHistoryAttachment),
});
export type MessageBoxHistoryMessage = z.infer<typeof MessageBoxHistoryMessage>;
export const MessageBoxHistorySessionEvent = z.strictObject({
  kind: z.enum(['session_started', 'session_ended']),
  id: z
    .string()
    .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}:(?:start|end)$/u),
  order_key: MessageBoxHistoryOrderKey,
  occurred_at: MessageBoxHistoryTimestamp,
  session_id: MessageBoxUuid,
  owner_user_id: MessageBoxUuid,
  group_id: MessageBoxUuid,
  actor: z.strictObject({ id: MessageBoxUuid, display_name: z.string() }).nullable(),
  close_reason: z.string().nullable(),
});
export type MessageBoxHistorySessionEvent = z.infer<typeof MessageBoxHistorySessionEvent>;
export const MessageBoxHistoryEntry = z.union([
  MessageBoxHistoryMessage,
  MessageBoxHistorySessionEvent,
]);
export type MessageBoxHistoryEntry = z.infer<typeof MessageBoxHistoryEntry>;
export const MessageBoxHistoryResponse = z.strictObject({
  subject_id: MessageBoxUuid,
  subject_version: counter,
  assignment_version: counter,
  dialog_generation: counter,
  access_revision: counter,
  items: z.array(MessageBoxHistoryEntry).max(100),
  older_cursor: z.string().nullable(),
  newer_cursor: z.string().nullable(),
  has_more: z.boolean(),
});
export type MessageBoxHistoryResponse = z.infer<typeof MessageBoxHistoryResponse>;

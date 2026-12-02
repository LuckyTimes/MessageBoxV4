import { z } from 'zod';
import {
  MessageBoxHistoryEntry,
  MessageBoxHistoryOrderKey,
  MessageBoxHistoryResponse,
  MessageBoxHistoryTimestamp,
} from './history.js';

const callLine = {
  order_key: MessageBoxHistoryOrderKey,
  occurred_at: MessageBoxHistoryTimestamp,
  direction: z.enum(['inbound', 'outbound']),
};
const historyUuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
export const MessageBoxHistoryCallLine = z.discriminatedUnion('kind', [
  z.strictObject({
    ...callLine,
    kind: z.literal('call_started'),
    id: z.string().regex(new RegExp(`^${historyUuid}:start$`, 'u')),
    outcome: z.null(),
  }),
  z.strictObject({
    ...callLine,
    kind: z.literal('call_ended'),
    id: z.string().regex(new RegExp(`^${historyUuid}:end$`, 'u')),
    outcome: z.enum(['completed', 'local_ended', 'rejected', 'error', 'unknown', 'interrupted']),
  }),
]);
export type MessageBoxHistoryCallLine = z.infer<typeof MessageBoxHistoryCallLine>;

export const MessageBoxHistoryEntryWithCalls = z.union([
  MessageBoxHistoryEntry,
  MessageBoxHistoryCallLine,
]);
export type MessageBoxHistoryEntryWithCalls = z.infer<typeof MessageBoxHistoryEntryWithCalls>;

/** GET subject history with include_calls=1 and an admitted call history owner. */
export const MessageBoxHistoryResponseWithCalls = MessageBoxHistoryResponse.extend({
  items: z.array(MessageBoxHistoryEntryWithCalls).max(100),
});
export type MessageBoxHistoryResponseWithCalls = z.infer<typeof MessageBoxHistoryResponseWithCalls>;

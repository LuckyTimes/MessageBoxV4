import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';

export const MessageBoxConversationResolveRequest = z.strictObject({
  accountId: MessageBoxUuid,
  address: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('phone'), value: z.e164() }),
    z.strictObject({
      kind: z.literal('username'),
      value: z
        .string()
        .min(1)
        .refine((value) => value.isWellFormed() && !/[\s\p{Cc}]/u.test(value)),
    }),
  ]),
});
export type MessageBoxConversationResolveRequest = z.infer<
  typeof MessageBoxConversationResolveRequest
>;

export const MessageBoxConversationResolveRefusal = z.strictObject({
  status: z.literal('unavailable'),
  reason: z.enum(['resource_unavailable', 'unsupported_address', 'provider_unavailable']),
});
export type MessageBoxConversationResolveRefusal = z.infer<
  typeof MessageBoxConversationResolveRefusal
>;

export const MessageBoxConversationResolveResponse = z.strictObject({
  status: z.literal('resolved'),
  conversation_id: MessageBoxUuid,
  subject_id: MessageBoxUuid,
});
export type MessageBoxConversationResolveResponse = z.infer<
  typeof MessageBoxConversationResolveResponse
>;

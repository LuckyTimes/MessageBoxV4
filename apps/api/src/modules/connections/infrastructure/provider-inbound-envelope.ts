import { z } from 'zod';
import { externalMessageSchema } from './provider-inbound-schema-2.js';
import { deliverySchema } from './provider-inbound-schema-2.js';
import { authFlowSchema } from './provider-inbound-schema-2.js';
import { historyInfoSchema } from './provider-inbound-schema-2.js';
import { conversationMetadataSchema } from './provider-inbound-schema-3.js';
import { contactStorySchema } from './provider-inbound-schema-3.js';
import { readReceiptSchema } from './provider-inbound-schema-3.js';
import { callHistoryEventSchema } from './provider-inbound-schema-4.js';
const envelopeFields = {
  schema_version: z.enum(['1']),
  event_id: z
    .string()
    .min(1)
    .refine((value) => value.isWellFormed() && !value.includes('\0')),
  account_id: z
    .string()
    .min(1)
    .refine((value) => value.isWellFormed() && !value.includes('\0')),
  occurred_at: z.iso
    .datetime({ offset: true })
    .refine((value) => value.isWellFormed() && !value.includes('\0')),
};
export const nativeEnvelopeSchema = z.discriminatedUnion('kind', [
  z
    .strictObject({ ...envelopeFields, kind: z.literal('message'), payload: externalMessageSchema })
    .readonly(),
  z
    .strictObject({ ...envelopeFields, kind: z.literal('status'), payload: deliverySchema })
    .readonly(),
  z
    .strictObject({ ...envelopeFields, kind: z.literal('account'), payload: authFlowSchema })
    .readonly(),
  z
    .strictObject({ ...envelopeFields, kind: z.literal('history'), payload: historyInfoSchema })
    .readonly(),
  z
    .strictObject({
      ...envelopeFields,
      kind: z.literal('conversation'),
      payload: conversationMetadataSchema,
    })
    .readonly(),
  z
    .strictObject({
      ...envelopeFields,
      kind: z.literal('contact_story'),
      payload: contactStorySchema,
    })
    .readonly(),
  z
    .strictObject({
      ...envelopeFields,
      kind: z.literal('read_receipt'),
      payload: readReceiptSchema,
    })
    .readonly(),
  z
    .strictObject({ ...envelopeFields, kind: z.literal('call'), payload: callHistoryEventSchema })
    .readonly(),
]);
export const nativePollSchema = z
  .strictObject({
    items: z.array(nativeEnvelopeSchema).max(100).readonly(),
    next_cursor: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    has_more: z.boolean(),
  })
  .readonly();

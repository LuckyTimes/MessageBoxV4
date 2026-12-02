// Frozen native c514894 transport values; Error.details is deliberately discarded.
import { z } from 'zod';
import { identitySchema } from './provider-inbound-schema-1.js';
import { mediaSchema } from './provider-inbound-schema-1.js';
export const conversationMetadataSchema = z
  .strictObject({
    external_conversation_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    title: z
      .string()
      .min(1)
      .max(1024)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    kind: z.enum(['direct', 'group', 'channel', 'unknown']).optional(),
  })
  .readonly();
export const storyTextContentSchema = z
  .strictObject({
    kind: z.enum(['text']),
    text: z
      .string()
      .min(1)
      .max(65536)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
  })
  .readonly();
export const storyImageContentSchema = z
  .strictObject({
    kind: z.enum(['image']),
    media: mediaSchema.refine((value) => value.kind === 'image'),
    text: z
      .union([
        z
          .string()
          .max(65536)
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
  })
  .readonly();
export const storyVideoContentSchema = z
  .strictObject({
    kind: z.enum(['video']),
    media: mediaSchema.refine((value) => value.kind === 'video'),
    text: z
      .union([
        z
          .string()
          .max(65536)
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
  })
  .readonly();
export const storyContentSchema = z.union([
  storyTextContentSchema,
  storyImageContentSchema,
  storyVideoContentSchema,
]);
export const contactStoryCreateSchema = z
  .strictObject({
    action: z.enum(['create']),
    external_story_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    author: identitySchema.refine((value) => value.messenger === 'whatsapp'),
    occurred_at: z.iso
      .datetime({ offset: true })
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    published_at: z.iso
      .datetime({ offset: true })
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    expires_at: z.iso
      .datetime({ offset: true })
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    content: storyContentSchema,
    author_aliases: z
      .array(
        z
          .string()
          .min(1)
          .max(1024)
          .regex(new RegExp('^[0-9]+@(s\\.whatsapp\\.net|lid)$', 'u'))
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
      )
      .max(2)
      .refine((values) => new Set(values).size === values.length)
      .readonly()
      .optional(),
  })
  .readonly();
export const contactStoryRevokeSchema = z
  .strictObject({
    action: z.enum(['revoke']),
    external_story_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    author: identitySchema.refine((value) => value.messenger === 'whatsapp'),
    occurred_at: z.iso
      .datetime({ offset: true })
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    author_aliases: z
      .array(
        z
          .string()
          .min(1)
          .max(1024)
          .regex(new RegExp('^[0-9]+@(s\\.whatsapp\\.net|lid)$', 'u'))
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
      )
      .max(2)
      .refine((values) => new Set(values).size === values.length)
      .readonly()
      .optional(),
  })
  .readonly();
export const contactStorySchema = z.union([contactStoryCreateSchema, contactStoryRevokeSchema]);
export const readReceiptSchema = z
  .strictObject({
    external_conversation_id: z
      .string()
      .max(19)
      .regex(new RegExp('^[1-9][0-9]{0,18}$', 'u'))
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    max_message_id: z.int().min(1).max(2147483647),
    receipt: z.enum(['read']),
    scope: z.enum(['outgoing']),
  })
  .readonly();

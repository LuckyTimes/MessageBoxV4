// Frozen native c514894 transport values; Error.details is deliberately discarded.
import { z } from 'zod';
export const identitySchema = z
  .strictObject({
    messenger: z.enum(['whatsapp', 'telegram', 'max']),
    external_peer_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    username: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    phone: z.union([
      z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
  })
  .readonly();
export const errorSchema = z
  .strictObject({
    code: z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
    message: z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
    retryable: z.boolean(),
    details: z.record(z.string(), z.json()).transform(() => Object.freeze({})),
  })
  .readonly();
export const mediaSchema = z
  .strictObject({
    media_id: z
      .string()
      .min(1)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    name: z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
    size: z.int().min(0),
    mime_type: z.string().refine((value) => value.isWellFormed() && !value.includes('\0')),
    kind: z.enum(['document', 'voice', 'image', 'video', 'audio', 'sticker']).optional(),
    duration_ms: z.int().min(0).optional(),
    state: z.enum(['pending', 'available', 'failed', 'unsupported']).optional(),
    retry_at: z
      .union([
        z.iso
          .datetime({ offset: true })
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
    error: z.union([errorSchema, z.null()]).optional(),
  })
  .readonly();
export const pollContentSchema = z
  .strictObject({
    kind: z.enum(['poll']),
    question: z
      .string()
      .min(1)
      .max(4096)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    options: z
      .array(
        z
          .string()
          .min(1)
          .max(1024)
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
      )
      .min(1)
      .max(256)
      .readonly(),
    selectable_options_count: z.int().min(0).max(256).optional(),
  })
  .readonly();
export const contactContentItemSchema = z
  .strictObject({
    display_name: z
      .string()
      .max(1024)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    vcard: z
      .string()
      .min(1)
      .max(65536)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
  })
  .readonly();
export const contactsContentSchema = z
  .strictObject({
    kind: z.enum(['contacts']),
    items: z.array(contactContentItemSchema).min(1).max(100).readonly(),
  })
  .readonly();
export const locationContentSchema = z
  .strictObject({
    kind: z.enum(['location']),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    name: z
      .union([
        z
          .string()
          .max(1024)
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
    address: z
      .union([
        z
          .string()
          .max(4096)
          .refine((value) => value.isWellFormed() && !value.includes('\0')),
        z.null(),
      ])
      .optional(),
  })
  .readonly();
export const messageContentSchema = z.union([
  pollContentSchema,
  contactsContentSchema,
  locationContentSchema,
]);

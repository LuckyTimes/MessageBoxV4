import { z } from 'zod';
import { MessageBoxStoryCursor } from './rich-content.js';
import { MessageBoxUuid } from './ids.js';
export const MediaDeliveryParams = z.strictObject({
  subjectId: MessageBoxUuid,
  attachmentId: MessageBoxUuid,
});
export type MediaDeliveryParams = z.infer<typeof MediaDeliveryParams>;
export const MediaDeliveryQuery = z.strictObject({
  dialog_generation: z
    .string()
    .regex(/^(0|[1-9]\d*)$/u)
    .transform(Number)
    .pipe(z.int().nonnegative().max(Number.MAX_SAFE_INTEGER)),
  message_id: MessageBoxUuid.optional(),
});
export type MediaDeliveryQuery = z.infer<typeof MediaDeliveryQuery>;
const stickerHash = z.string().regex(/^[a-f0-9]{64}$/u);
const archiveEntry = z.strictObject({
  offset: z.int().nonnegative(),
  length: z.int().positive(),
  compression: z.enum(['stored', 'deflate-raw']),
});
const stickerPlayback = z.discriminatedUnion('format', [
  z.strictObject({
    format: z.literal('tgs'),
    bytes: z.int().positive().max(65536),
    sha256: stickerHash,
  }),
  z
    .strictObject({
      format: z.literal('was'),
      bytes: z.int().positive().max(1048576),
      sha256: stickerHash,
      entry: archiveEntry,
    })
    .refine((value) => value.entry.offset + value.entry.length <= value.bytes),
]);
export const MessageBoxPrivateRichContentQuery = z.strictObject({
  account_id: MessageBoxUuid.transform((id) => id.toLowerCase()),
  conversation_id: MessageBoxUuid.transform((id) => id.toLowerCase()),
  dialog_generation: MediaDeliveryQuery.shape.dialog_generation,
});
export type MessageBoxPrivateRichContentQuery = z.infer<typeof MessageBoxPrivateRichContentQuery>;

export const MediaDeliveryStateResponse = z
  .strictObject({
    id: MessageBoxUuid,
    state: z.enum(['pending', 'available', 'failed', 'unsupported']),
    retry_at: z.iso.datetime().nullable(),
    sticker: stickerPlayback.optional(),
  })
  .refine((value) => !value.sticker || value.state === 'available');
export type MediaDeliveryStateResponse = z.infer<typeof MediaDeliveryStateResponse>;
export const MediaDeliveryRangeError = z.strictObject({
  code: z.literal('RANGE_NOT_SATISFIABLE'),
  message: z.literal('Range is not satisfiable.'),
});
export type MediaDeliveryRangeError = z.infer<typeof MediaDeliveryRangeError>;

export const MessageBoxPrivateStoryPageQuery = MessageBoxPrivateRichContentQuery.extend({
  cursor: MessageBoxStoryCursor.optional(),
});

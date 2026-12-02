import { z } from 'zod';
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
export const MediaDeliveryStateResponse = z.strictObject({
  id: MessageBoxUuid,
  state: z.enum(['pending', 'available', 'failed', 'unsupported']),
  retry_at: z.iso.datetime().nullable(),
});
export type MediaDeliveryStateResponse = z.infer<typeof MediaDeliveryStateResponse>;
export const MediaDeliveryRangeError = z.strictObject({
  code: z.literal('RANGE_NOT_SATISFIABLE'),
  message: z.literal('Range is not satisfiable.'),
});
export type MediaDeliveryRangeError = z.infer<typeof MediaDeliveryRangeError>;

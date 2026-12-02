import { z } from 'zod';
import { LocationListQuery } from './locations.js';
export const ManualBlockComment = z
  .string()
  .trim()
  .refine(
    (value) =>
      value.isWellFormed() &&
      !value.includes('\0') &&
      Array.from(value).length >= 1 &&
      Array.from(value).length <= 2000,
  );
export const ManualBlockRoomParams = z.strictObject({ roomId: z.uuid() });
export const ManualBlockParams = z.strictObject({ roomId: z.uuid(), blockId: z.uuid() });
const instant = z.iso
  .datetime({ offset: true })
  .refine((value) => !/\.\d{4,}/.test(value), 'Точность времени — не более миллисекунд');
export const CreateManualBlockRequest = z.strictObject({
  start: instant,
  end: instant,
  comment: ManualBlockComment,
});
export type CreateManualBlockRequest = z.infer<typeof CreateManualBlockRequest>;
export const UpdateManualBlockRequest = z.strictObject({ comment: ManualBlockComment });
export type UpdateManualBlockRequest = z.infer<typeof UpdateManualBlockRequest>;
export const ManualBlockListQuery = LocationListQuery;
export type ManualBlockListQuery = z.infer<typeof ManualBlockListQuery>;
export const ManualBlockResponse = z.strictObject({
  id: z.uuid(),
  roomId: z.uuid(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  comment: ManualBlockComment,
  removedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ManualBlockResponse = z.infer<typeof ManualBlockResponse>;
export const ManualBlockListResponse = z.strictObject({
  items: z.array(ManualBlockResponse),
  total: z.number().int().nonnegative(),
});
export type ManualBlockListResponse = z.infer<typeof ManualBlockListResponse>;

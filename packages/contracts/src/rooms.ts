import { z } from 'zod';
import { LocationListQuery } from './locations.js';

export const RoomName = z
  .string()
  .trim()
  .refine(
    (value) =>
      value.isWellFormed() &&
      !value.includes('\0') &&
      Array.from(value).length >= 1 &&
      Array.from(value).length <= 200,
  );
export const RoomDescription = z
  .string()
  .trim()
  .refine(
    (value) => value.isWellFormed() && !value.includes('\0') && Array.from(value).length <= 10000,
  )
  .transform((value) => value || null)
  .nullable();
const equipmentIds = z
  .array(z.uuid().transform((value) => value.toLowerCase()))
  .refine((ids) => new Set(ids).size === ids.length);
export const RoomParams = z.strictObject({ id: z.uuid() });
export const CreateRoomRequest = z.strictObject({
  name: RoomName,
  description: RoomDescription.optional(),
  equipmentIds: equipmentIds.default([]),
});
export type CreateRoomRequest = z.infer<typeof CreateRoomRequest>;
export const SetRoomEquipmentRequest = z
  .strictObject({
    addIds: equipmentIds.default([]),
    removeIds: equipmentIds.default([]),
  })
  .refine(
    (value) =>
      value.addIds.length + value.removeIds.length > 0 &&
      !value.addIds.some((id) => value.removeIds.includes(id)),
    'Укажите непересекающиеся изменения оборудования',
  );
export type SetRoomEquipmentRequest = z.infer<typeof SetRoomEquipmentRequest>;
export const UpdateRoomRequest = z
  .strictObject({
    name: RoomName.optional(),
    description: RoomDescription.optional(),
    equipmentChanges: SetRoomEquipmentRequest.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Укажите изменения');
export type UpdateRoomRequest = z.infer<typeof UpdateRoomRequest>;
export const RoomResponse = z.strictObject({
  isPublished: z.boolean().optional(),
  isClosed: z.boolean().optional(),
  id: z.uuid(),
  locationId: z.uuid(),
  name: RoomName,
  description: RoomDescription,
  equipment: z.array(
    z.strictObject({ id: z.uuid(), name: z.string(), visible: z.boolean().optional() }),
  ),
});
export type RoomResponse = z.infer<typeof RoomResponse>;
export const RoomListQuery = LocationListQuery;
export type RoomListQuery = z.infer<typeof RoomListQuery>;
export const RoomListResponse = z.strictObject({
  items: z.array(RoomResponse),
  total: z.number().int().nonnegative(),
});
export type RoomListResponse = z.infer<typeof RoomListResponse>;

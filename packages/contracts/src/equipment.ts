import { z } from 'zod';
const name = z
  .string()
  .trim()
  .min(1)
  .refine((v) => v.isWellFormed() && Array.from(v).length <= 120 && !/\p{Cc}/u.test(v));
export const EquipmentId = z.uuid();

export const CreateEquipmentRequest = z.strictObject({ name });
export type CreateEquipmentRequest = z.infer<typeof CreateEquipmentRequest>;
export const RenameEquipmentRequest = z.strictObject({ name });
export type RenameEquipmentRequest = z.infer<typeof RenameEquipmentRequest>;
export const SetEquipmentVisibilityRequest = z.strictObject({ visible: z.boolean() });
export type SetEquipmentVisibilityRequest = z.infer<typeof SetEquipmentVisibilityRequest>;
export const EquipmentResponse = z.strictObject({ id: EquipmentId, name });
export type EquipmentResponse = z.infer<typeof EquipmentResponse>;
export const AdminEquipmentResponse = EquipmentResponse.extend({ visible: z.boolean() });
export type AdminEquipmentResponse = z.infer<typeof AdminEquipmentResponse>;
export const EquipmentListResponse = z.strictObject({ items: z.array(EquipmentResponse) });
export type EquipmentListResponse = z.infer<typeof EquipmentListResponse>;
export const AdminEquipmentListResponse = z.strictObject({
  items: z.array(AdminEquipmentResponse),
});
export type AdminEquipmentListResponse = z.infer<typeof AdminEquipmentListResponse>;

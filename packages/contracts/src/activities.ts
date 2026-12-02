import { z } from 'zod';
const name = z
  .string()
  .trim()
  .min(1)
  .refine((v) => v.isWellFormed() && Array.from(v).length <= 120 && !/\p{Cc}/u.test(v));
export const ActivityId = z.uuid();

export const CreateActivityRequest = z.strictObject({ name });
export type CreateActivityRequest = z.infer<typeof CreateActivityRequest>;
export const RenameActivityRequest = z.strictObject({ name });
export type RenameActivityRequest = z.infer<typeof RenameActivityRequest>;
export const SetActivityVisibilityRequest = z.strictObject({ visible: z.boolean() });
export type SetActivityVisibilityRequest = z.infer<typeof SetActivityVisibilityRequest>;
export const ActivityResponse = z.strictObject({ id: ActivityId, name });
export type ActivityResponse = z.infer<typeof ActivityResponse>;
export const AdminActivityResponse = ActivityResponse.extend({ visible: z.boolean() });
export type AdminActivityResponse = z.infer<typeof AdminActivityResponse>;
export const ActivityListResponse = z.strictObject({ items: z.array(ActivityResponse) });
export type ActivityListResponse = z.infer<typeof ActivityListResponse>;
export const AdminActivityListResponse = z.strictObject({ items: z.array(AdminActivityResponse) });
export type AdminActivityListResponse = z.infer<typeof AdminActivityListResponse>;

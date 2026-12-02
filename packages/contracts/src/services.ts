import { z } from 'zod';
const name = z
  .string()
  .trim()
  .min(1)
  .refine((v) => v.isWellFormed() && Array.from(v).length <= 120 && !/\p{Cc}/u.test(v));
export const ServiceId = z.uuid();
const activityIds = z.array(z.uuid()).refine((ids) => new Set(ids).size === ids.length);
export const SetServiceActivitiesRequest = z.strictObject({ activityIds });
export type SetServiceActivitiesRequest = z.infer<typeof SetServiceActivitiesRequest>;
export const CreateServiceRequest = z.strictObject({ name, activityIds: activityIds.default([]) });
export type CreateServiceRequest = z.infer<typeof CreateServiceRequest>;
export const RenameServiceRequest = z.strictObject({ name });
export type RenameServiceRequest = z.infer<typeof RenameServiceRequest>;
export const SetServiceVisibilityRequest = z.strictObject({ visible: z.boolean() });
export type SetServiceVisibilityRequest = z.infer<typeof SetServiceVisibilityRequest>;
export const ServiceResponse = z.strictObject({ id: ServiceId, name, activityIds });
export type ServiceResponse = z.infer<typeof ServiceResponse>;
export const AdminServiceResponse = ServiceResponse.extend({ visible: z.boolean() });
export type AdminServiceResponse = z.infer<typeof AdminServiceResponse>;
export const ServiceListResponse = z.strictObject({ items: z.array(ServiceResponse) });
export type ServiceListResponse = z.infer<typeof ServiceListResponse>;
export const AdminServiceListResponse = z.strictObject({ items: z.array(AdminServiceResponse) });
export type AdminServiceListResponse = z.infer<typeof AdminServiceListResponse>;

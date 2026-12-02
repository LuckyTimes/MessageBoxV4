import { z } from 'zod';
import { PlaceName, PlaceDescription, PublicContacts, PublicContactsPatch } from './holdings.js';

export const LocationParams = z.strictObject({ id: z.uuid() });
export const CreateLocationRequest = z.strictObject({
  name: PlaceName.optional(),
  description: PlaceDescription.optional(),
  contactOverrides: PublicContactsPatch.optional(),
});
export type CreateLocationRequest = z.infer<typeof CreateLocationRequest>;
export const UpdateLocationRequest = CreateLocationRequest.refine(
  (value) => Object.keys(value).length > 0,
  'Укажите изменения',
);
export type UpdateLocationRequest = z.infer<typeof UpdateLocationRequest>;
export const LocationResponse = z.strictObject({
  isPublished: z.boolean().optional(),
  isClosed: z.boolean().optional(),
  id: z.uuid(),
  holdingId: z.uuid(),
  name: PlaceName,
  description: PlaceDescription,
  contactOverrides: PublicContacts,
  effectiveContacts: PublicContacts,
});
export type LocationResponse = z.infer<typeof LocationResponse>;
export const LocationListQuery = z.strictObject({
  offset: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type LocationListQuery = z.infer<typeof LocationListQuery>;
export const LocationListResponse = z.strictObject({
  items: z.array(LocationResponse),
  total: z.number().int().nonnegative(),
});
export type LocationListResponse = z.infer<typeof LocationListResponse>;

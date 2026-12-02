import { z } from 'zod';
import { GeographyCity, GeographyAddress, GeographyPoint } from './geography.js';
export const LocationGeographyResponse = z.strictObject({
  city: GeographyCity,
  address: GeographyAddress,
  point: GeographyPoint,
});
export type LocationGeographyResponse = z.infer<typeof LocationGeographyResponse>;
export const UpdateLocationGeographyRequest = z.strictObject({
  point: GeographyPoint.optional(),
  selectionToken: z.string().min(1).max(16384),
});
export type UpdateLocationGeographyRequest = z.infer<typeof UpdateLocationGeographyRequest>;

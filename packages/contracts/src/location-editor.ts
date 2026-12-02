import { z } from 'zod';
import { LocationResponse, CreateLocationRequest } from './locations.js';
import { LocationGeographyResponse } from './location-geography.js';
import { VerifyGeographyRequest } from './geography.js';
export const LocationEditorRequest = z.strictObject({
  id: z.uuid(),
  holdingId: z.uuid(),
  revision: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
  content: CreateLocationRequest,
  geography: VerifyGeographyRequest.optional(),
});
export type LocationEditorRequest = z.infer<typeof LocationEditorRequest>;
export const LocationEditorResponse = z.strictObject({
  location: LocationResponse,
  geography: LocationGeographyResponse.nullable(),
  mapId: z.uuid().nullable(),
  revision: z.string(),
});
export type LocationEditorResponse = z.infer<typeof LocationEditorResponse>;

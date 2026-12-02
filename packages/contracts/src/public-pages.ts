import { z } from 'zod';
import { PublicContacts } from './holdings.js';
import { GeographyCity, GeographyPoint } from './geography.js';
import { PractitionerContacts, PractitionerServiceOffering } from './practitioners.js';
import { PractitionerScheduleRequest } from './practitioner-schedules.js';
import { RoomScheduleRequest } from './room-schedules.js';
import { RentalTermsResponse } from './rental-terms.js';
const publicContent = { id: z.uuid(), name: z.string(), description: z.string().nullable() };
export const PublicHoldingResponse = z.strictObject({
  ...publicContent,
  resource: z.literal('holdings'),
  contacts: PublicContacts,
});
export const PublicLocationResponse = z.strictObject({
  ...publicContent,
  resource: z.literal('locations'),
  holdingId: z.uuid(),
  contacts: PublicContacts,
  city: GeographyCity,
  address: z.string(),
  point: GeographyPoint,
  mapUrl: z.string().nullable(),
});
export const PublicRoomResponse = z.strictObject({
  ...publicContent,
  resource: z.literal('rooms'),
  locationId: z.uuid(),
  equipment: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  schedule: RoomScheduleRequest,
  rentalTerms: RentalTermsResponse.optional(),
});
export const PublicPractitionerResponse = z.strictObject({
  ...publicContent,
  resource: z.literal('practitioners'),
  city: GeographyCity,
  education: z.string().nullable(),
  contacts: PractitionerContacts,
  activities: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  services: z.array(PractitionerServiceOffering.extend({ name: z.string() })),
  schedule: PractitionerScheduleRequest,
});
export const PublicPageResponse = z.discriminatedUnion('resource', [
  PublicHoldingResponse,
  PublicLocationResponse,
  PublicRoomResponse,
  PublicPractitionerResponse,
]);
export type PublicPageResponse = z.infer<typeof PublicPageResponse>;

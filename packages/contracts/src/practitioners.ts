import { z } from 'zod';
import { PractitionerName } from './accounts.js';
import { GeographyCity } from './geography.js';
export const PractitionerParams = z.strictObject({ id: z.uuid() });
export const PractitionerProfileResponse = z.strictObject({
  id: z.uuid(),
  name: PractitionerName,
  city: GeographyCity.nullable(),
});
export type PractitionerProfileResponse = z.infer<typeof PractitionerProfileResponse>;
export const SetPractitionerCityRequest = z.strictObject({
  selectionToken: z.string().min(1).max(16384),
});
export type SetPractitionerCityRequest = z.infer<typeof SetPractitionerCityRequest>;

const profileText = z
  .string()
  .trim()
  .refine((s) => s.isWellFormed() && !s.includes('\0'))
  .transform((s) => s || null)
  .nullable();
const profileEmail = profileText.pipe(z.email().nullable());
const profileWebsite = profileText.pipe(z.url({ protocol: /^https?$/ }).nullable());
export const PractitionerContacts = z.strictObject({
  phone: profileText,
  contactEmail: profileEmail,
  telegram: profileText,
  whatsapp: profileText,
  website: profileWebsite,
});
export const UpdatePractitionerContentRequest = z
  .strictObject({
    name: PractitionerName.optional(),
    description: profileText.optional(),
    education: profileText.optional(),
    contacts: PractitionerContacts.partial()
      .refine((v) => Object.keys(v).length > 0)
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0);
export type UpdatePractitionerContentRequest = z.infer<typeof UpdatePractitionerContentRequest>;
const normalizedId = z.uuid().transform((id) => id.toLowerCase());
const selectedIds = z.array(normalizedId).refine((ids) => new Set(ids).size === ids.length);
export const UpdatePractitionerActivitiesRequest = z
  .strictObject({
    addIds: selectedIds,
    removeIds: selectedIds,
  })
  .refine(
    (v) =>
      v.addIds.length + v.removeIds.length > 0 && !v.addIds.some((id) => v.removeIds.includes(id)),
  );
export type UpdatePractitionerActivitiesRequest = z.infer<
  typeof UpdatePractitionerActivitiesRequest
>;
export const PractitionerServicePrice = z.strictObject({
  minor: z
    .string()
    .regex(/^[1-9]\d*$/)
    .max(19)
    .refine((v) => /^[1-9]\d{0,18}$/.test(v) && BigInt(v) <= 9223372036854775807n),
  currency: z.literal('RUB'),
});
export const PractitionerServiceOffering = z.strictObject({
  serviceId: z.uuid(),
  price: PractitionerServicePrice.nullable(),
  durationMinutes: z.number().int().positive().max(2147483647).nullable(),
});
export type PractitionerServiceOffering = z.infer<typeof PractitionerServiceOffering>;
export const UpdatePractitionerServicesRequest = z
  .strictObject({
    upsert: z.array(PractitionerServiceOffering.extend({ serviceId: normalizedId })),
    removeIds: selectedIds,
  })
  .refine(
    (v) =>
      v.upsert.length + v.removeIds.length > 0 &&
      new Set(v.upsert.map((s) => s.serviceId)).size === v.upsert.length &&
      !v.upsert.some((s) => v.removeIds.includes(s.serviceId)),
  );
export type UpdatePractitionerServicesRequest = z.infer<typeof UpdatePractitionerServicesRequest>;
export const PractitionerDetailsResponse = PractitionerProfileResponse.extend({
  editable: z.boolean(),
  description: profileText,
  education: profileText,
  contacts: PractitionerContacts,
  activities: z.array(z.strictObject({ id: z.uuid(), name: z.string(), visible: z.boolean() })),
  services: z.array(PractitionerServiceOffering.extend({ name: z.string(), visible: z.boolean() })),
});
export type PractitionerDetailsResponse = z.infer<typeof PractitionerDetailsResponse>;

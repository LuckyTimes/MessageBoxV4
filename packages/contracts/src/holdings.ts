import { z } from 'zod';

export const PlaceName = z
  .string()
  .trim()
  .refine(
    (value) => value.isWellFormed() && !value.includes('\0') && Array.from(value).length <= 200,
  )
  .transform((value) => value || null)
  .nullable();
export const PlaceDescription = z
  .string()
  .trim()
  .refine(
    (value) => value.isWellFormed() && !value.includes('\0') && Array.from(value).length <= 10000,
  )
  .transform((value) => value || null)
  .nullable();
const contactText = z
  .string()
  .trim()
  .refine(
    (value) => value.isWellFormed() && !value.includes('\0') && Array.from(value).length <= 200,
  )
  .transform((value) => value || null)
  .nullable();
const contactEmail = z
  .string()
  .trim()
  .transform((value) => value || null)
  .pipe(z.email().max(254).nullable())
  .nullable();
const website = z
  .string()
  .trim()
  .refine((value) => !value.includes('\0'))
  .transform((value) => value || null)
  .pipe(
    z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullable(),
  )
  .nullable();
export const PublicContacts = z.strictObject({
  phone: contactText,
  contactEmail,
  telegram: contactText,
  whatsapp: contactText,
  website,
});
export type PublicContacts = z.infer<typeof PublicContacts>;
export const PublicContactsPatch = PublicContacts.partial().refine(
  (value) => Object.keys(value).length > 0,
  'Укажите контакт',
);
export const HoldingParams = z.strictObject({ id: z.uuid() });
export const HoldingResponse = z.strictObject({
  isPublished: z.boolean().optional(),
  id: z.uuid(),
  ownerAccountId: z.uuid(),
  name: PlaceName,
  description: PlaceDescription,
  contacts: PublicContacts,
});
export type HoldingResponse = z.infer<typeof HoldingResponse>;
export const UpdateHoldingRequest = z
  .strictObject({
    name: PlaceName.optional(),
    description: PlaceDescription.optional(),
    contacts: PublicContactsPatch.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Укажите изменения');
export type UpdateHoldingRequest = z.infer<typeof UpdateHoldingRequest>;

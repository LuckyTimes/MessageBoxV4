import { z } from 'zod';
import { GeographyCity } from './geography.js';
import { PublicContacts } from './holdings.js';
const minor = z
  .string()
  .regex(/^(0|[1-9]\d*)$/)
  .max(30);
const id = z.uuid().transform((value) => value.toLowerCase());
const equipmentIds = z
  .string()
  .max(4000)
  .transform((value) => value.split(','))
  .pipe(z.array(id).max(100))
  .default([]);
const localStart = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):(?:00|15|30|45):00$/u)
  .refine((value) => z.iso.date().safeParse(value.slice(0, 10)).success);
export const LocationSearchQuery = z
  .strictObject({
    holdingId: id.optional(),
    locationId: id.optional(),
    minTotalMinor: minor.optional(),
    maxTotalMinor: minor.optional(),
    cityId: z.string().min(1).max(4096).optional(),
    equipmentIds,
    start: localStart.optional(),
    durationMinutes: z.coerce.number().int().positive().max(527040).multipleOf(15).default(60),
    offset: z.coerce.number().int().min(0).max(1000000).default(0),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (value) =>
      value.minTotalMinor === undefined ||
      value.maxTotalMinor === undefined ||
      value.minTotalMinor.length < value.maxTotalMinor.length ||
      (value.minTotalMinor.length === value.maxTotalMinor.length &&
        value.minTotalMinor <= value.maxTotalMinor),
    {
      message: 'Минимальная цена не может превышать максимальную',
      path: ['minTotalMinor'],
    },
  )
  .refine((value) => !value.start || Boolean(value.cityId), {
    message: 'Для поиска по времени выберите город',
    path: ['cityId'],
  });
export type LocationSearchQuery = z.infer<typeof LocationSearchQuery>;
export const LocationSearchRoom = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  equipment: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  availability: z.enum(['not_checked', 'available']),
  rentalPrice: z
    .strictObject({
      totalMinor: minor,
      hourlyReferenceMinor: minor,
      currency: z.literal('RUB'),
      durationMinutes: z.number().int().positive(),
    })
    .optional(),
});
export type LocationSearchRoom = z.infer<typeof LocationSearchRoom>;
export const LocationSearchItem = z.strictObject({
  id: z.uuid(),
  holdingId: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  city: GeographyCity,
  address: z.string(),
  contacts: PublicContacts,
  mapUrl: z.string().nullable(),
  rooms: z.array(LocationSearchRoom),
  rentalPrice: z
    .strictObject({
      fromTotalMinor: minor,
      hourlyReferenceFromMinor: minor,
      currency: z.literal('RUB'),
      durationMinutes: z.number().int().positive(),
    })
    .optional(),
  interval: z
    .strictObject({ start: z.iso.datetime(), end: z.iso.datetime(), timezone: z.string() })
    .nullable(),
});
export type LocationSearchItem = z.infer<typeof LocationSearchItem>;
export const LocationSearchResponse = z.strictObject({
  items: z.array(LocationSearchItem),
  total: z.number().int().nonnegative(),
});
export type LocationSearchResponse = z.infer<typeof LocationSearchResponse>;

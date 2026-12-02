import { z } from 'zod';
import { GeographyCity } from './geography.js';
import { PublicPractitionerResponse } from './public-pages.js';

const id = z.uuid().transform((value) => value.toLowerCase());
const localDate = z.iso.date().refine((value) => !value.startsWith('0000-'));
export const PractitionerSearchInterval = z
  .strictObject({
    startDate: localDate,
    startMinute: z.number().int().min(0).max(1425).multipleOf(15),
    endDate: localDate,
    endMinute: z.number().int().min(0).max(1440).multipleOf(15),
  })
  .refine(({ startDate, startMinute, endDate, endMinute }) => {
    const duration =
      (Date.parse(endDate) - Date.parse(startDate)) / 60000 + endMinute - startMinute;
    return duration > 0 && duration <= 527040;
  }, 'Диапазон поиска должен быть положительным и не превышать 366 суток');
export const PractitionerSearchRequest = z.strictObject({
  cityToken: z.string().min(1).max(16384).optional(),
  locationId: id.optional(),
  activityId: id.optional(),
  serviceIds: z.array(id).default([]),
  interval: PractitionerSearchInterval.optional(),
  offset: z.number().int().min(0).max(2147483647).default(0),
  limit: z.number().int().min(1).max(100).default(20),
});
export type PractitionerSearchRequest = z.infer<typeof PractitionerSearchRequest>;
export const PractitionerSearchResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      practitioner: PublicPractitionerResponse,
      matchingIntervals: z.array(
        z.strictObject({
          startAt: z.iso.datetime({ offset: true }),
          endAt: z.iso.datetime({ offset: true }),
        }),
      ),
    }),
  ),
  total: z.number().int().nonnegative(),
  searchCity: GeographyCity.nullable(),
});
export type PractitionerSearchResponse = z.infer<typeof PractitionerSearchResponse>;

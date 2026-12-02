import { z } from 'zod';

const instant = z.iso
  .datetime({ offset: true })
  .refine((value) => !/\.\d{4,}/.test(value), 'Точность времени — не более миллисекунд');
const quarter = (value: string): boolean => Date.parse(value) % 900000 === 0;
const range = {
  start: instant.refine(quarter, 'Начало должно соответствовать 15-минутной сетке'),
  end: instant.refine(quarter, 'Конец должен соответствовать 15-минутной сетке'),
  durationMinutes: z.coerce.number().int().min(15).max(1440).multipleOf(15).default(60),
};
const validRange = (value: { start: string; end: string }): boolean => {
  const duration = Date.parse(value.end) - Date.parse(value.start);
  return duration > 0 && duration <= 43 * 86400000;
};
export const PublicRoomAvailabilityQuery = z
  .strictObject(range)
  .refine(validRange, 'Диапазон календаря должен быть от 0 до 43 суток');
export type PublicRoomAvailabilityQuery = z.infer<typeof PublicRoomAvailabilityQuery>;

export const PublicLocationAvailabilityQuery = z
  .strictObject({
    ...range,
    offset: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
    limit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .refine(validRange, 'Диапазон календаря должен быть от 0 до 43 суток');
export type PublicLocationAvailabilityQuery = z.infer<typeof PublicLocationAvailabilityQuery>;

export const PublicAvailabilityParams = z.strictObject({
  resource: z.enum(['locations', 'rooms']),
  id: z.uuid().transform((value) => value.toLowerCase()),
});
export type PublicAvailabilityParams = z.infer<typeof PublicAvailabilityParams>;

export const PublicAvailabilityStart = z.strictObject({
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  state: z.enum([
    'available',
    'busy',
    'outside_hours',
    'past',
    'outside_horizon',
    'duration_invalid',
    'personal_conflict',
    'unavailable',
  ]),
});
export type PublicAvailabilityStart = z.infer<typeof PublicAvailabilityStart>;

export const PublicAvailabilityRoom = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  minimumDurationMinutes: z.number().int().min(15).max(240).multipleOf(15),
  maximumDurationMinutes: z.number().int().min(15).max(1440).multipleOf(15),
  bookingHorizonDays: z.number().int().positive(),
  servicingMinutes: z.number().int().nonnegative().multipleOf(15),
  busy: z.array(
    z.strictObject({ start: z.iso.datetime(), end: z.iso.datetime(), title: z.literal('Занято') }),
  ),
  starts: z.array(PublicAvailabilityStart).max(4128),
});
export type PublicAvailabilityRoom = z.infer<typeof PublicAvailabilityRoom>;

export const PublicAvailabilityResponse = z.strictObject({
  resource: z.enum(['locations', 'rooms']),
  id: z.uuid(),
  locationId: z.uuid(),
  locationName: z.string(),
  timezone: z.string().min(1),
  serverNow: z.iso.datetime(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  durationMinutes: z.number().int().min(15).max(1440).multipleOf(15),
  context: z.enum(['public', 'practitioner']),
  rooms: z.array(PublicAvailabilityRoom).max(20),
  total: z.number().int().nonnegative(),
  offset: z.number().int().nonnegative(),
  limit: z.number().int().min(1).max(20),
});
export type PublicAvailabilityResponse = z.infer<typeof PublicAvailabilityResponse>;

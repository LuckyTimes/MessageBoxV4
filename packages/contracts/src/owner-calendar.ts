import { z } from 'zod';
export const OwnerCalendarQuery = z
  .strictObject({
    start: z.iso.datetime({ offset: true }),
    end: z.iso.datetime({ offset: true }),
  })
  .refine(({ start, end }) => {
    const duration = Date.parse(end) - Date.parse(start);
    return duration > 0 && duration <= 43 * 86400000;
  }, 'Диапазон календаря должен быть от 0 до 43 суток');
export type OwnerCalendarQuery = z.infer<typeof OwnerCalendarQuery>;
export const OwnerCalendarEvent = z.strictObject({
  id: z.string(),
  roomId: z.uuid(),
  kind: z.enum(['booking', 'servicing', 'block']),
  title: z.string(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  bookingId: z.uuid().nullable(),
  blockId: z.uuid().nullable(),
  comment: z.string().nullable(),
});
export type OwnerCalendarEvent = z.infer<typeof OwnerCalendarEvent>;
export const OwnerCalendarResponse = z.strictObject({
  locationId: z.uuid(),
  locationName: z.string().nullable(),
  timezone: z.string().nullable(),
  rooms: z.array(z.strictObject({ id: z.uuid(), title: z.string() })),
  events: z.array(OwnerCalendarEvent),
});
export type OwnerCalendarResponse = z.infer<typeof OwnerCalendarResponse>;

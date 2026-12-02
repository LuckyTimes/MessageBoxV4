import { z } from 'zod';
import { OwnerCalendarQuery } from './owner-calendar.js';
export const PractitionerCalendarQuery = OwnerCalendarQuery;
export type PractitionerCalendarQuery = z.infer<typeof PractitionerCalendarQuery>;
export const PractitionerCalendarEvent = z.strictObject({
  id: z.uuid(),
  roomId: z.uuid(),
  locationId: z.uuid(),
  roomName: z.string(),
  locationName: z.string(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  durationMinutes: z.number().int().positive(),
  isCancelled: z.boolean(),
});
export type PractitionerCalendarEvent = z.infer<typeof PractitionerCalendarEvent>;
export const PractitionerCalendarResponse = z.strictObject({
  timezone: z.string(),
  events: z.array(PractitionerCalendarEvent),
});
export type PractitionerCalendarResponse = z.infer<typeof PractitionerCalendarResponse>;
export const RoomCalendarResponse = z.strictObject({
  roomId: z.uuid(),
  roomName: z.string(),
  locationName: z.string(),
  timezone: z.string(),
  events: z.array(
    z.strictObject({
      start: z.iso.datetime(),
      end: z.iso.datetime(),
      title: z.literal('Занято'),
    }),
  ),
});
export type RoomCalendarResponse = z.infer<typeof RoomCalendarResponse>;

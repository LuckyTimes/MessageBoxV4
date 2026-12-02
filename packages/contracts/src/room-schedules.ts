import { z } from 'zod';
import { LocationGeographyResponse } from './location-geography.js';
export { LocationGeographyResponse, UpdateLocationGeographyRequest } from './location-geography.js';
export const ScheduleInterval = z.strictObject({
  startMinute: z.number().int().min(0).max(1425).multipleOf(15),
  endMinute: z.number().int().min(15).max(1440).multipleOf(15),
});
export const RoomScheduleRequest = z.strictObject({
  weekly: z
    .array(
      z.strictObject({
        weekday: z.number().int().min(1).max(7),
        intervals: z.array(ScheduleInterval),
      }),
    )
    .max(7),
  exceptions: z.array(
    z.strictObject({
      date: z.iso.date(),
      intervals: z.array(ScheduleInterval),
    }),
  ),
});
export type RoomScheduleRequest = z.infer<typeof RoomScheduleRequest>;
export const RoomScheduleResponse = z.strictObject({
  roomId: z.uuid(),
  roomName: z.string(),
  locationId: z.uuid(),
  locationName: z.string().nullable(),
  geography: LocationGeographyResponse.nullable(),
  schedule: RoomScheduleRequest,
});
export type RoomScheduleResponse = z.infer<typeof RoomScheduleResponse>;

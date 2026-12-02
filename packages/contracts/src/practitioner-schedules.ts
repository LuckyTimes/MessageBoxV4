import { z } from 'zod';
import { GeographyCity } from './geography.js';
const InformationalInterval = z.strictObject({
  startMinute: z.number().int().min(0).max(1425).multipleOf(15),
  endMinute: z.number().int().min(15).max(1440).multipleOf(15),
});
export const PractitionerScheduleRequest = z.strictObject({
  weekly: z
    .array(
      z.strictObject({
        weekday: z.number().int().min(1).max(7),
        intervals: z.array(InformationalInterval),
      }),
    )
    .max(7),
  exceptions: z.array(
    z.strictObject({ date: z.iso.date(), intervals: z.array(InformationalInterval) }),
  ),
});
export type PractitionerScheduleRequest = z.infer<typeof PractitionerScheduleRequest>;
export const PractitionerScheduleResponse = z.strictObject({
  practitionerId: z.uuid(),
  name: z.string(),
  city: GeographyCity.nullable(),
  schedule: PractitionerScheduleRequest,
});
export type PractitionerScheduleResponse = z.infer<typeof PractitionerScheduleResponse>;

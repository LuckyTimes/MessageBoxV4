import { z } from 'zod';
export const ShortenBookingServicingRequest = z.strictObject({
  servicingMinutes: z.number().int().nonnegative().multipleOf(15),
});
export type ShortenBookingServicingRequest = z.infer<typeof ShortenBookingServicingRequest>;
export const BookingServicingResponse = z.strictObject({
  bookingId: z.uuid(),
  servicingMinutes: z.number().int().nonnegative().multipleOf(15),
  servicingEnd: z.iso.datetime(),
});
export type BookingServicingResponse = z.infer<typeof BookingServicingResponse>;

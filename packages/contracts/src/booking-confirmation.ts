import { z } from 'zod';
import { RentalTermsResponse } from './rental-terms.js';

const minor = z
  .string()
  .regex(/^(0|[1-9]\d*)$/)
  .max(30);
const instant = z.iso
  .datetime({ offset: true })
  .refine((value) => !/\.\d{4,}/.test(value), 'Точность времени — не более миллисекунд')
  .transform((value) => new Date(value).toISOString());
const id = z.uuid().transform((value) => value.toLowerCase());
export const BookingConfirmationRequest = z.strictObject({
  attemptId: id,
  roomId: id,
  start: instant,
  end: instant,
  confirmedTotalMinor: minor,
});
export type BookingConfirmationRequest = z.infer<typeof BookingConfirmationRequest>;
export const BookingSnapshots = z.strictObject({
  roomName: z.string(),
  locationName: z.string(),
  holdingName: z.string(),
  practitionerName: z.string(),
  address: z.string(),
  timezone: z.string(),
});
export const BookingQuote = z.strictObject({
  priceMinor: minor,
  currency: z.literal('RUB'),
  durationMinutes: z.number().int().positive(),
  servicingMinutes: z.number().int().nonnegative(),
});
export const ConfirmedBooking = z.strictObject({
  outcome: z.literal('confirmed'),
  attemptId: id,
  bookingId: id,
  roomId: id,
  start: instant,
  end: instant,
  quote: BookingQuote,
  terms: RentalTermsResponse,
  snapshots: BookingSnapshots,
});
export const BookingRejectionCode = z.enum([
  'PRICE_CHANGED',
  'ATTEMPT_PAYLOAD_MISMATCH',
  'OWNER_UNAVAILABLE',
  'ROOM_UNAVAILABLE',
  'PRACTITIONER_UNAVAILABLE',
  'OUTSIDE_WORKING_HOURS',
  'ROOM_OCCUPIED',
  'MANUALLY_BLOCKED',
  'PRACTITIONER_OCCUPIED',
  'INVALID_TARIFF',
  'INVALID_DURATION',
  'INVALID_HORIZON',
  'INVALID_SERVICING',
  'TERMS_NOT_CONFIGURED',
  'DURATION_OUT_OF_RANGE',
  'START_IN_PAST',
  'OUTSIDE_HORIZON',
  'INVALID_INTERVAL',
]);
export const RejectedBooking = z.strictObject({
  outcome: z.literal('rejected'),
  attemptId: id,
  code: BookingRejectionCode,
  quote: BookingQuote.optional(),
});
export const BookingConfirmationResult = z.discriminatedUnion('outcome', [
  ConfirmedBooking,
  RejectedBooking,
]);
export type BookingConfirmationResult = z.infer<typeof BookingConfirmationResult>;

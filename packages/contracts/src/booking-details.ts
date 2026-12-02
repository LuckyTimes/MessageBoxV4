import { BookingCancellation } from './booking-cancellation.js';
import { z } from 'zod';
import {
  BookingConfirmationRequest,
  BookingQuote,
  BookingSnapshots,
  BookingRejectionCode,
} from './booking-confirmation.js';
import { RentalTermsResponse } from './rental-terms.js';
import { PublicContacts } from './holdings.js';
import { PractitionerContacts } from './practitioners.js';

export const BookingQuoteRequest = BookingConfirmationRequest.pick({
  roomId: true,
  start: true,
  end: true,
});
export type BookingQuoteRequest = z.infer<typeof BookingQuoteRequest>;
export const BookingQuoteResult = z.discriminatedUnion('outcome', [
  z.strictObject({
    outcome: z.literal('available'),
    ...BookingQuoteRequest.shape,
    timezone: z.string(),
    roomName: z.string(),
    locationName: z.string(),
    quote: BookingQuote,
  }),
  z.strictObject({ outcome: z.literal('rejected'), code: BookingRejectionCode }),
]);
export type BookingQuoteResult = z.infer<typeof BookingQuoteResult>;
export const BookingParams = z.strictObject({ id: z.uuid() });
export type BookingParams = z.infer<typeof BookingParams>;
export const BookingDetailsResponse = z.strictObject({
  id: z.uuid(),
  roomId: z.uuid(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  isCancelled: z.boolean(),
  cancellation: BookingCancellation.nullable().optional(),
  quote: BookingQuote,
  terms: RentalTermsResponse,
  snapshots: BookingSnapshots,
  timezone: z.string(),
  locationContacts: PublicContacts,
  practitionerContacts: PractitionerContacts,
});
export type BookingDetailsResponse = z.infer<typeof BookingDetailsResponse>;

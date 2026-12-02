import { z } from 'zod';
import { BookingSnapshots } from './booking-confirmation.js';
export const BookingCancellation = z.strictObject({
  actorId: z.uuid(),
  actorRole: z.enum(['owner', 'practitioner', 'admin']),
  cause: z.enum(['ordinary', 'admin', 'owner_close', 'practitioner_hide', 'practitioner_block']),
  reason: z.string().trim().min(1).max(2000),
  cancelledAt: z.iso.datetime(),
});
export type BookingCancellation = z.infer<typeof BookingCancellation>;
export const CancelBookingRequest = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .refine((value) => value.isWellFormed() && !value.includes('\0')),
});
export type CancelBookingRequest = z.infer<typeof CancelBookingRequest>;
export const BookingListQuery = z.strictObject({
  offset: z.coerce.number().int().min(0).max(2147483647).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type BookingListQuery = z.infer<typeof BookingListQuery>;
export const BookingListResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.uuid(),
      start: z.iso.datetime(),
      end: z.iso.datetime(),
      isCancelled: z.boolean(),
      snapshots: BookingSnapshots,
      cancellation: BookingCancellation.nullable(),
    }),
  ),
  total: z.number().int().nonnegative(),
});
export type BookingListResponse = z.infer<typeof BookingListResponse>;

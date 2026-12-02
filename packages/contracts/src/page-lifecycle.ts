import { z } from 'zod';
import { PublicationResponse } from './publication.js';
export const PageLifecycleParams = z.strictObject({
  resource: z.enum(['rooms', 'locations', 'practitioners']),
  id: z.uuid(),
});
export type PageLifecycleParams = z.infer<typeof PageLifecycleParams>;
export const PageLifecycleRequest = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .refine((value) => value.isWellFormed() && !value.includes('\0')),
  confirmed: z.literal(true),
});
export type PageLifecycleRequest = z.infer<typeof PageLifecycleRequest>;
export const PageLifecycleResponse = z.strictObject({
  publication: PublicationResponse,
  cancelledBookings: z.number().int().nonnegative(),
});
export type PageLifecycleResponse = z.infer<typeof PageLifecycleResponse>;

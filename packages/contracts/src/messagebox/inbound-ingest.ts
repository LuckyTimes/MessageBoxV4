import { z } from 'zod';
export const InboundPollRequest = z.strictObject({});
export type InboundPollRequest = z.infer<typeof InboundPollRequest>;
export const InboundPollResponse = z.strictObject({
  status: z.enum(['acknowledged', 'unknown']),
  events: z.int().nonnegative(),
});
export type InboundPollResponse = z.infer<typeof InboundPollResponse>;

import { z } from 'zod';
export const AccountLifecycleRequest = z.strictObject({
  action: z.enum(['block', 'unblock', 'delete']),
});
export type AccountLifecycleRequest = z.infer<typeof AccountLifecycleRequest>;
export const AccountLifecycleResponse = z.strictObject({
  accountId: z.uuid(),
  status: z.enum(['active', 'blocked', 'deleted']),
  cancelledBookings: z.number().int().nonnegative(),
});
export type AccountLifecycleResponse = z.infer<typeof AccountLifecycleResponse>;

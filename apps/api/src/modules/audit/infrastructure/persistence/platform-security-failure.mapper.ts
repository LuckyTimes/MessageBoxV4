import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const failure = z
  .strictObject({
    action: z.enum(['authentication_denied', 'sso_denied', 'embed_denied']),
    reason: z.enum([
      'AUTHENTICATION_REQUIRED',
      'SESSION_UNAVAILABLE',
      'ACCESS_DENIED',
      'LAUNCH_UNAVAILABLE',
      'RATE_LIMITED',
    ]),
    correlationId: z.uuid(),
  })
  .refine(
    (value) => value.action !== 'authentication_denied' || value.reason !== 'LAUNCH_UNAVAILABLE',
  );
const statusByReason = {
  AUTHENTICATION_REQUIRED: 401,
  SESSION_UNAVAILABLE: 401,
  ACCESS_DENIED: 403,
  LAUNCH_UNAVAILABLE: 410,
  RATE_LIMITED: 429,
} as const;
export type PlatformSecurityInsert = Readonly<
  z.infer<typeof failure> & { eventId: string; httpStatus: 401 | 403 | 410 | 429 }
>;

export function toPlatformSecurityInsert(input: unknown): PlatformSecurityInsert | null {
  const parsed = failure.safeParse(input);
  if (!parsed.success) return null;
  return Object.freeze({
    eventId: randomUUID(),
    action: parsed.data.action,
    reason: parsed.data.reason,
    httpStatus: statusByReason[parsed.data.reason],
    correlationId: parsed.data.correlationId,
  });
}

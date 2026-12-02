import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import {
  LocalAuthenticationUnavailableError,
  type LocalOriginalSessionReference,
  type LocalSessionEvidence,
} from '../domain/local-auth.js';

const revision = z
  .string()
  .regex(/^[1-9][0-9]{0,18}$/)
  .refine((value) => BigInt(value) <= 9223372036854775807n);
const schema = z.strictObject({
  version: z.literal(1),
  purpose: z.literal('original_local_session'),
  tenantId: z.uuid(),
  userId: z.uuid(),
  membershipId: z.uuid(),
  sessionId: z.uuid(),
  credentialRevision: revision,
  authRevision: revision,
  membershipRevision: revision,
  rowVersion: revision,
  expiresAt: z.iso.datetime({ precision: 6 }),
  integrity: z.string().regex(/^[0-9a-f]{64}$/),
});

export function parseOriginalSessionReference(input: unknown): LocalOriginalSessionReference {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new LocalAuthenticationUnavailableError();
  return Object.freeze(parsed.data);
}

export function sealOriginalSessionReference(
  session: LocalSessionEvidence,
): LocalOriginalSessionReference {
  if (session.revokedAt !== null || !/^[0-9a-f]{64}$/.test(session.credentialHash))
    throw new LocalAuthenticationUnavailableError();
  const fields = {
    version: 1,
    purpose: 'original_local_session',
    tenantId: session.tenantId,
    userId: session.userId,
    membershipId: session.membershipId,
    sessionId: session.sessionId,
    credentialRevision: session.credentialRevision.toString(),
    authRevision: session.authRevision.toString(),
    membershipRevision: session.membershipRevision.toString(),
    rowVersion: session.rowVersion.toString(),
    expiresAt: session.expiresAt,
  } as const;
  // Independent protocol domain; neither the key nor this tag can be used as an HTTP cookie/CSRF.
  const integrity = createHmac('sha256', Buffer.from(session.credentialHash, 'hex'))
    .update('messagebox.identity.original-local-session.v1\0')
    .update(JSON.stringify(fields))
    .digest('hex');
  return parseOriginalSessionReference({ ...fields, integrity });
}

export function requireOriginalSessionReference(
  reference: LocalOriginalSessionReference,
  session: LocalSessionEvidence,
): void {
  const expected = sealOriginalSessionReference(session);
  const valid = timingSafeEqual(
    Buffer.from(reference.integrity, 'hex'),
    Buffer.from(expected.integrity, 'hex'),
  );
  if (
    !valid ||
    Object.entries(expected).some(([key, value]) => Reflect.get(reference, key) !== value)
  )
    throw new LocalAuthenticationUnavailableError();
}

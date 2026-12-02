import { z } from 'zod';
import { DomainError } from '#shared/domain/domain-error';

export class LocalSessionLookupUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Session lookup unavailable.');
  }
}

// Owner-private descriptor. This SELECT never issues a tenant binding or an auth proof.
export const localSessionLookupSql = `SELECT id, tenant_id, user_id, membership_id,
  to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS expires_at,
  to_char(revoked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS revoked_at,
  credential_revision, auth_revision, membership_revision, csrf_hash, row_version
FROM identity.local_auth_sessions
WHERE tenant_id = $1::uuid AND token_hash = $2::bytea
LIMIT 2`;

const lookupInput = z.strictObject({
  candidateTenantId: z.uuid(),
  wholeCredentialSha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const revision = z
  .union([
    z.bigint(),
    z
      .string()
      .regex(/^[1-9][0-9]{0,18}$/)
      .transform((value) => BigInt(value)),
  ])
  .pipe(z.bigint().positive().max(9223372036854775807n));
const exactTimestamp = z.iso.datetime({ precision: 6 });
const candidateRow = z.strictObject({
  id: z.uuid(),
  tenant_id: z.uuid(),
  user_id: z.uuid(),
  membership_id: z.uuid(),
  expires_at: exactTimestamp,
  revoked_at: exactTimestamp.nullable(),
  credential_revision: revision,
  auth_revision: revision,
  membership_revision: revision,
  csrf_hash: z.instanceof(Buffer).refine((value) => value.length === 32),
  row_version: revision,
});
export type LocalSessionLookupCandidate = z.infer<typeof candidateRow>;

export function localSessionLookupParameters(input: unknown): readonly [string, Buffer] {
  const parsed = lookupInput.safeParse(input);
  if (!parsed.success) throw new LocalSessionLookupUnavailableError();
  return [parsed.data.candidateTenantId, Buffer.from(parsed.data.wholeCredentialSha256, 'hex')];
}

export function parseLocalSessionLookupRows(rows: unknown): LocalSessionLookupCandidate | null {
  const parsed = z.array(candidateRow).max(1).safeParse(rows);
  if (!parsed.success) throw new LocalSessionLookupUnavailableError();
  const row = parsed.data[0];
  if (!row) return null;
  return {
    ...row,
    csrf_hash: Buffer.from(row.csrf_hash),
  };
}

// Compare only against an equally precise authoritative DB instant, never an app clock.
export function localSessionTimestampMicroseconds(value: string): bigint {
  const parsed = exactTimestamp.safeParse(value);
  if (!parsed.success) throw new LocalSessionLookupUnavailableError();
  const wholeSecond = Date.parse(parsed.data.slice(0, 19) + 'Z');
  return BigInt(wholeSecond) * 1000n + BigInt(parsed.data.slice(20, 26));
}

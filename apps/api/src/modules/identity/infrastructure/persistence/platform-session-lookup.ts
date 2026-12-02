import { z } from 'zod';
import { LocalAuthenticationUnavailableError } from '../../domain/local-auth.js';
const revision = z.string().regex(/^[1-9][0-9]*$/).transform(BigInt);
const row = z.strictObject({
  session_id: z.uuid(), principal_id: z.uuid(),
  token_hash: z.string().regex(/^[a-f0-9]{64}$/), csrf_hash: z.string().regex(/^[a-f0-9]{64}$/),
  credential_revision: revision, auth_revision: revision, grant_revision: revision, row_version: revision,
  expires_at: z.string(), revoked_at: z.string().nullable(), is_unexpired: z.boolean(),
});
export type PlatformSessionRecord = z.infer<typeof row>;
export const platformSessionLookupSql = `SELECT id AS session_id, principal_id,
 encode(token_hash, 'hex') AS token_hash, encode(csrf_hash, 'hex') AS csrf_hash,
 credential_revision, auth_revision, grant_revision, row_version,
 to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS expires_at,
 to_char(revoked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS revoked_at,
 expires_at > clock_timestamp() AS is_unexpired
 FROM identity.platform_auth_sessions
 WHERE principal_id = $1::uuid AND token_hash = $2::bytea LIMIT 2`;
export const platformSessionCurrentSql = platformSessionLookupSql;
export function parsePlatformSession(rows: readonly Readonly<Record<string, unknown>>[]): PlatformSessionRecord | null {
  if (rows.length > 1) throw new LocalAuthenticationUnavailableError();
  if (rows.length === 0) return null;
  const parsed = row.safeParse(rows[0]);
  if (!parsed.success) throw new LocalAuthenticationUnavailableError();
  return parsed.data;
}

export const platformSessionIssueSql = `WITH moment AS MATERIALIZED (SELECT clock_timestamp() AS now)
INSERT INTO identity.platform_auth_sessions
 (id, principal_id, token_hash, csrf_hash, credential_revision, auth_revision, grant_revision,
 row_version, created_at, updated_at, expires_at)
SELECT $1::uuid, $2::uuid, $3::bytea, $4::bytea, $5::bigint, $6::bigint, $7::bigint,
 1, now, now, now + interval '12 hours' FROM moment
RETURNING id AS session_id`;
export const platformSessionRevokeSql = `UPDATE identity.platform_auth_sessions
SET revoked_at = clock_timestamp(), updated_at = clock_timestamp(), row_version = row_version + 1
WHERE principal_id = $1::uuid AND token_hash = $2::bytea AND revoked_at IS NULL
RETURNING row_version::text AS row_version`;
export const platformBootstrapCurrentSql = `SELECT encode(csrf_hash, 'hex') AS csrf_hash,
 consumed_at IS NOT NULL AS consumed, expires_at > clock_timestamp() AS is_unexpired
FROM identity.local_auth_bootstraps WHERE token_hash = $1::bytea LIMIT 2`;
export const platformBootstrapConsumeSql = `UPDATE identity.local_auth_bootstraps
SET consumed_at = clock_timestamp()
WHERE token_hash = $1::bytea AND csrf_hash = $2::bytea
 AND consumed_at IS NULL AND expires_at > clock_timestamp()
RETURNING encode(token_hash, 'hex') AS token_hash`;

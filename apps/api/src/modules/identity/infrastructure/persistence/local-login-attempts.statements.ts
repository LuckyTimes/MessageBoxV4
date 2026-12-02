import type { LocalLoginAttemptResult } from '../../application/local-login-attempt.port.js';
import { z } from 'zod';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';

const updateExisting = `WITH moment AS MATERIALIZED (SELECT clock_timestamp() AS now)
UPDATE identity.local_login_attempts AS a
SET attempts = CASE WHEN a.window_started < m.now - interval '15 minutes'
                    THEN 1 ELSE LEAST(a.attempts + 1, 16) END,
    window_started = CASE WHEN a.window_started < m.now - interval '15 minutes'
                          THEN m.now ELSE a.window_started END
FROM moment m WHERE a.bucket_digest = $1::bytea
RETURNING a.attempts <= 15 AS allowed,
  CASE WHEN a.attempts <= 15 THEN 0
       ELSE LEAST(901, GREATEST(1,
         floor(extract(epoch FROM a.window_started + interval '15 minutes' - m.now))::integer + 1))
  END AS retry_after_seconds`;

// The executor issues recheckExisting as a NEW statement after allocationLock.
// A snapshot taken before waiting for the lock cannot enforce the global bound.
export const localLoginAttemptStatements = Object.freeze({
  updateExisting,
  allocationLock:
    "SELECT pg_advisory_xact_lock(hashtextextended('messagebox:identity:login-attempt-allocation:v1', 0))",
  recheckExisting: updateExisting,
  cleanupExpired: `WITH victims AS MATERIALIZED (
    SELECT bucket_digest FROM identity.local_login_attempts
    WHERE window_started < clock_timestamp() - interval '15 minutes'
    ORDER BY window_started, bucket_digest LIMIT 1000
  )
  DELETE FROM identity.local_login_attempts AS a USING victims
  WHERE a.bucket_digest = victims.bucket_digest
    AND a.window_started < clock_timestamp() - interval '15 minutes'`,
  countBuckets:
    'SELECT count(*)::integer AS bucket_count FROM (SELECT bucket_digest FROM identity.local_login_attempts LIMIT 100000) AS bounded',
  insertNew: `INSERT INTO identity.local_login_attempts(bucket_digest, attempts, window_started)
    VALUES($1::bytea, 1, clock_timestamp())
    RETURNING true AS allowed, 0::integer AS retry_after_seconds`,
});
const resultRow = z.discriminatedUnion('allowed', [
  z.strictObject({ allowed: z.literal(true), retry_after_seconds: z.literal(0) }),
  z.strictObject({
    allowed: z.literal(false),
    retry_after_seconds: z.number().int().min(1).max(901),
  }),
]);
export function parseLoginAttemptResult(
  rows: readonly Readonly<Record<string, unknown>>[],
): LocalLoginAttemptResult {
  if (rows.length !== 1) throw new DatabaseUnavailableError();
  const parsed = resultRow.safeParse(rows[0]);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze({
    allowed: parsed.data.allowed,
    retryAfterSeconds: parsed.data.retry_after_seconds,
  });
}

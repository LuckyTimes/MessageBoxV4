// Allocation lock precedes every count in a separate READ COMMITTED statement.
export const localAuthBootstrapStatements = Object.freeze({
  allocationLock:
    "SELECT pg_advisory_xact_lock(hashtextextended('messagebox:identity:bootstrap-allocation:v1', 0))",
  cleanupExpired: `WITH victims AS MATERIALIZED (
    SELECT token_hash FROM identity.local_auth_bootstraps
    WHERE expires_at <= clock_timestamp() ORDER BY expires_at, token_hash LIMIT 1000
  ) DELETE FROM identity.local_auth_bootstraps b USING victims
    WHERE b.token_hash = victims.token_hash AND b.expires_at <= clock_timestamp()`,
  countAllocations: `SELECT
    (SELECT count(*)::integer FROM (SELECT token_hash FROM identity.local_auth_bootstraps
      WHERE expires_at > clock_timestamp() LIMIT 100000) live) AS live_count,
    (SELECT count(*)::integer FROM (SELECT token_hash FROM identity.local_auth_bootstraps
      WHERE ip_digest = $1::bytea AND created_at > clock_timestamp() - interval '15 minutes'
      LIMIT 30) recent) AS ip_count`,
  insertNew: `WITH moment AS MATERIALIZED (SELECT clock_timestamp() AS now)
    INSERT INTO identity.local_auth_bootstraps(token_hash, csrf_hash, ip_digest, created_at, expires_at)
    SELECT $1::bytea, $2::bytea, $3::bytea, now, now + interval '15 minutes' FROM moment`,
  restore: `SELECT encode(csrf_hash, 'hex') AS csrf_hash
    FROM identity.local_auth_bootstraps WHERE token_hash = $1::bytea
      AND consumed_at IS NULL AND expires_at > clock_timestamp() LIMIT 2`,
});

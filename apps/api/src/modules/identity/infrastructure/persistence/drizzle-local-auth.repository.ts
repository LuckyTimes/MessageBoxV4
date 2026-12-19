import {
  parseOriginalSessionReference,
  sealOriginalSessionReference,
  requireOriginalSessionReference,
} from '../local-original-session-reference.js';
import type { LocalOriginalSessionReference } from '../../domain/local-auth.js';
import { LocalCsrfRejectedError } from '../../domain/local-auth.js';
import {
  deriveLocalSessionCsrf,
  matchesLocalSessionCsrf,
  matchesLocalSessionCsrfHash,
  verifyLocalSessionCsrf,
} from '../local-auth-csrf.js';
import { Inject, Injectable } from '@nestjs/common';
import type { MembershipState } from '../../domain/memberships.js';
import { sql } from 'drizzle-orm';
import {
  LocalSessionLookupPort,
  LocalSessionLookupRegistration,
} from '#platform/database/control-operation';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { LocalSessionReader } from '../../application/local-auth.js';
import type { CurrentLocalSession, LocalSessionEvidence } from '../../domain/local-auth.js';
import { parseLocalCredential } from '../local-auth-adapter.js';
import {
  LocalSessionLookupUnavailableError,
  localSessionLookupParameters,
  localSessionLookupSql,
  parseLocalSessionLookupRows,
  type LocalSessionLookupCandidate,
} from './local-session-lookup.js';

function evidence(row: LocalSessionLookupCandidate, credentialHash: string): LocalSessionEvidence {
  return {
    sessionId: row.id,
    tenantId: row.tenant_id,
    userId: row.user_id,
    membershipId: row.membership_id,
    credentialHash,
    credentialRevision: row.credential_revision,
    authRevision: row.auth_revision,
    membershipRevision: row.membership_revision,
    rowVersion: row.row_version,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
  };
}

@Injectable()
export class DrizzleLocalAuthRepository extends LocalSessionReader {
  csrfToken(credential: string): string {
    return deriveLocalSessionCsrf(credential);
  }
  constructor(
    private readonly lookupPort: LocalSessionLookupPort,
    registration: LocalSessionLookupRegistration,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
    registration.registerSessionLookup(localSessionLookupSql);
  }

  async require(credential: string, presented: unknown, signal?: AbortSignal): Promise<void> {
    const parsed = parseLocalCredential(credential);
    const candidate = await this.findCandidate(
      {
        candidateTenantId: parsed.tenantId,
        wholeCredentialSha256: parsed.credentialHash,
      },
      signal,
    );
    if (!candidate || !verifyLocalSessionCsrf(credential, presented, candidate.csrf_hash))
      throw new LocalCsrfRejectedError();
  }

  async findCandidate(
    input: unknown,
    signal?: AbortSignal,
  ): Promise<LocalSessionLookupCandidate | null> {
    const [tenantId, hash] = localSessionLookupParameters(input);
    const rows = await this.lookupPort.lookup(
      {
        candidateTenantId: tenantId.toLowerCase(),
        wholeCredentialSha256: hash.toString('hex'),
      },
      signal,
    );
    const candidate = parseLocalSessionLookupRows(rows);
    if (candidate !== null && candidate.tenant_id !== tenantId.toLowerCase()) {
      throw new LocalSessionLookupUnavailableError();
    }
    return candidate;
  }

  async findByCookie(
    credential: string,
    signal?: AbortSignal,
  ): Promise<LocalSessionEvidence | null> {
    const parsed = parseLocalCredential(credential);
    const row = await this.findCandidate(
      {
        candidateTenantId: parsed.tenantId,
        wholeCredentialSha256: parsed.credentialHash,
      },
      signal,
    );
    return row ? evidence(row, parsed.credentialHash) : null;
  }

  async findForReadMutation(
    credential: string,
    presented: unknown,
    signal?: AbortSignal,
  ): Promise<LocalSessionEvidence | null> {
    const parsed = parseLocalCredential(credential);
    const candidate = await this.findCandidate(
      {
        candidateTenantId: parsed.tenantId,
        wholeCredentialSha256: parsed.credentialHash,
      },
      signal,
    );
    if (!matchesLocalSessionCsrf(credential, presented)) throw new LocalCsrfRejectedError();
    if (candidate?.revoked_at !== null) return null;
    if (!matchesLocalSessionCsrfHash(presented, candidate.csrf_hash)) {
      throw new LocalCsrfRejectedError();
    }
    return evidence(candidate, parsed.credentialHash);
  }

  async findCurrent(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    reference: LocalSessionEvidence,
  ): Promise<CurrentLocalSession | null> {
    const db = this.database.resolve(scope, binding);
    const result = await db.execute(sql`
      SELECT id, tenant_id, user_id, membership_id,
        to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS expires_at,
        to_char(revoked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS revoked_at,
        credential_revision, auth_revision, membership_revision, csrf_hash, row_version,
        clock_timestamp() < expires_at AS is_unexpired
      FROM identity.local_auth_sessions
      WHERE tenant_id = ${binding.tenantId}::uuid AND id = ${reference.sessionId}::uuid
        AND token_hash = ${Buffer.from(reference.credentialHash, 'hex')}::bytea
      LIMIT 2
    `);
    if (result.rows.length > 1) throw new LocalSessionLookupUnavailableError();
    const row = result.rows[0];
    if (!row) return null;
    const { is_unexpired: isUnexpired, ...candidateRow } = row;
    if (typeof isUnexpired !== 'boolean') throw new LocalSessionLookupUnavailableError();
    const candidate = parseLocalSessionLookupRows([candidateRow]);
    if (!candidate) throw new LocalSessionLookupUnavailableError();
    return { session: evidence(candidate, reference.credentialHash), isUnexpired };
  }
  parse(reference: unknown): LocalOriginalSessionReference {
    return parseOriginalSessionReference(reference);
  }

  seal(reference: LocalSessionEvidence): LocalOriginalSessionReference {
    return sealOriginalSessionReference(reference);
  }

  async findOriginal(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    reference: LocalOriginalSessionReference,
  ): Promise<CurrentLocalSession | null> {
    const result = await this.database.resolve(scope, binding).execute(sql`
      SELECT id, tenant_id, user_id, membership_id, token_hash,
        to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS expires_at,
        to_char(revoked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS revoked_at,
        credential_revision, auth_revision, membership_revision, csrf_hash, row_version,
        clock_timestamp() < expires_at AS is_unexpired
      FROM identity.local_auth_sessions
      WHERE tenant_id = ${binding.tenantId}::uuid AND id = ${reference.sessionId}::uuid
      LIMIT 2
    `);
    if (result.rows.length > 1) throw new LocalSessionLookupUnavailableError();
    const row = result.rows[0];
    if (!row) return null;
    const { token_hash: tokenHash, is_unexpired: isUnexpired, ...candidateRow } = row;
    if (!Buffer.isBuffer(tokenHash) || tokenHash.length !== 32 || typeof isUnexpired !== 'boolean')
      throw new LocalSessionLookupUnavailableError();
    const candidate = parseLocalSessionLookupRows([candidateRow]);
    if (!candidate) throw new LocalSessionLookupUnavailableError();
    const session = evidence(candidate, tokenHash.toString('hex'));
    requireOriginalSessionReference(reference, session);
    return { session, isUnexpired };
  }

  async requireCurrentCsrf(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    reference: LocalSessionEvidence,
    expectedCsrfHash: Buffer,
  ): Promise<void> {
    if (expectedCsrfHash.length !== 32) throw new LocalCsrfRejectedError();
    const result = await this.database.resolve(scope, binding).execute(sql`
      SELECT id FROM identity.local_auth_sessions
      WHERE tenant_id = ${binding.tenantId}::uuid AND id = ${reference.sessionId}::uuid
        AND token_hash = ${Buffer.from(reference.credentialHash, 'hex')}::bytea
        AND csrf_hash = ${expectedCsrfHash}::bytea
        AND expires_at = ${reference.expiresAt}::timestamptz
        AND expires_at > clock_timestamp()
    `);
    if (result.rows.length !== 1) throw new LocalCsrfRejectedError();
  }

  async requireBootstrap(
    scope: TransactionScope,
    input: Readonly<{
      binding: TrustedTenantBinding;
      tokenHash: string;
      csrfHash: Buffer;
      consumed: boolean;
    }>,
  ): Promise<void> {
    const result = await this.database.resolve(scope, input.binding).execute(sql`
      SELECT token_hash FROM identity.local_auth_bootstraps
      WHERE token_hash = ${Buffer.from(input.tokenHash, 'hex')}::bytea
        AND csrf_hash = ${input.csrfHash}::bytea AND expires_at > clock_timestamp()
        AND (consumed_at IS NOT NULL) = ${input.consumed}
    `);
    if (result.rows.length !== 1) throw new LocalSessionLookupUnavailableError();
  }

  async consumeBootstrap(
    scope: TransactionScope,
    input: Readonly<{ binding: TrustedTenantBinding; tokenHash: string; csrfHash: Buffer }>,
  ): Promise<void> {
    const result = await this.database.resolve(scope, input.binding).execute(sql`
      UPDATE identity.local_auth_bootstraps SET consumed_at = clock_timestamp()
      WHERE token_hash = ${Buffer.from(input.tokenHash, 'hex')}::bytea
        AND csrf_hash = ${input.csrfHash}::bytea
        AND consumed_at IS NULL AND expires_at > clock_timestamp()
      RETURNING token_hash
    `);
    if (result.rows.length !== 1) throw new LocalSessionLookupUnavailableError();
  }

  async issue(
    scope: TransactionScope,
    input: Readonly<{
      member: MembershipState;
      sessionId: string;
      tokenHash: string;
      csrfHash: Buffer;
    }>,
  ): Promise<void> {
    const binding = { tenantId: input.member.tenantId, actorId: input.member.userId };
    await this.database.resolve(scope, binding).execute(sql`
      WITH moment AS MATERIALIZED (SELECT clock_timestamp() AS now)
      INSERT INTO identity.local_auth_sessions
        (id, tenant_id, user_id, membership_id, token_hash, csrf_hash,
         credential_revision, auth_revision, membership_revision, row_version,
         created_at, updated_at, expires_at)
      SELECT ${input.sessionId}::uuid, ${binding.tenantId}::uuid, ${binding.actorId}::uuid,
        ${input.member.membershipId}::uuid, ${Buffer.from(input.tokenHash, 'hex')}::bytea,
        ${input.csrfHash}::bytea, ${input.member.credentialRevision}::bigint,
        ${input.member.authRevision}::bigint, ${input.member.membershipRevision}::bigint,
        1, now, now, now + interval '12 hours' FROM moment
    `);
  }

  async revokePredecessor(
    scope: TransactionScope,
    input: Readonly<{ binding: TrustedTenantBinding; credentialHash: string }>,
  ): Promise<void> {
    await this.database.resolve(scope, input.binding).execute(sql`
      WITH retired AS (UPDATE identity.local_auth_sessions SET revoked_at = clock_timestamp(),
        updated_at = clock_timestamp(), row_version = row_version + 1
      WHERE tenant_id = ${input.binding.tenantId}::uuid
        AND token_hash = ${Buffer.from(input.credentialHash, 'hex')}::bytea
        AND revoked_at IS NULL
        RETURNING tenant_id, user_id, id, membership_revision, credential_revision, auth_revision)
      INSERT INTO identity.change_intents
        (id, tenant_id, actor_user_id, user_id, session_id, reason, config_version,
         membership_revision, credential_revision, auth_revision)
      SELECT gen_random_uuid(), r.tenant_id, ${input.binding.actorId}::uuid, r.user_id, r.id,
        'session_revoked',
        (SELECT config_version FROM identity.memberships WHERE tenant_id=r.tenant_id AND user_id=r.user_id),
        r.membership_revision, r.credential_revision, r.auth_revision FROM retired r
    `);
  }

  async requireIssued(
    scope: TransactionScope,
    input: Readonly<{
      binding: TrustedTenantBinding;
      sessionId: string;
      tokenHash: string;
      member: MembershipState;
    }>,
  ): Promise<void> {
    const result = await this.database.resolve(scope, input.binding).execute(sql`
      SELECT id FROM identity.local_auth_sessions
      WHERE tenant_id = ${input.binding.tenantId}::uuid AND id = ${input.sessionId}::uuid
        AND user_id = ${input.binding.actorId}::uuid
        AND membership_id = ${input.member.membershipId}::uuid
        AND token_hash = ${Buffer.from(input.tokenHash, 'hex')}::bytea
        AND credential_revision = ${input.member.credentialRevision}::bigint
        AND auth_revision = ${input.member.authRevision}::bigint
        AND membership_revision = ${input.member.membershipRevision}::bigint
        AND revoked_at IS NULL AND expires_at > clock_timestamp() AND row_version = 1
    `);
    if (result.rows.length !== 1) throw new LocalSessionLookupUnavailableError();
  }
}

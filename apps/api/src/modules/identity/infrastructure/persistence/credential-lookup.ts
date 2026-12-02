import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  LocalCredentialLookupPort,
  LocalCredentialLookupRegistration,
} from '#platform/database/control-operation';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { ReadinessPort } from '#platform/health/readiness.port';
import {
  CredentialCandidateLookup,
  type CredentialLookupRecord,
} from '../../application/memberships.js';
import { z } from 'zod';
import { PasswordCodecUnavailableError } from '../../application/password-codec.js';
export const emailCollation = Object.freeze({
  namespace: 'pg_catalog',
  name: 'und-x-icu',
  version: '153.128',
});
export const emailCollationCheckSql = `SELECT c.collprovider = 'i' AND c.collisdeterministic
  AND c.collversion = '153.128' AND pg_catalog.pg_collation_actual_version(c.oid) = '153.128' AS valid
FROM pg_catalog.pg_collation c JOIN pg_catalog.pg_namespace n ON n.oid = c.collnamespace
WHERE n.nspname = 'pg_catalog' AND c.collname = 'und-x-icu'`;
export const normalizeEmailSql =
  'SELECT lower($1::text COLLATE pg_catalog."und-x-icu") AS normalized_email';
export const localCredentialLookupSql = `SELECT u.id AS user_id, u.tenant_id, u.email, u.name, u.enabled AS user_enabled,
  m.id AS membership_id, m.role, m.enabled AS membership_enabled, m.has_owner_grant,
  m.config_version, m.membership_revision, m.auth_revision, c.credential_revision, c.encoded_hash
FROM identity.users u
JOIN identity.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id
JOIN identity.password_credentials c ON c.tenant_id = u.tenant_id AND c.user_id = u.id
WHERE u.tenant_id = $1::uuid
  AND lower(u.email COLLATE pg_catalog."und-x-icu") = lower($2::text COLLATE pg_catalog."und-x-icu")
LIMIT 2`;
const lookupInput = z.strictObject({
  candidateTenantId: z.uuid(),
  email: z.string(),
});
export function credentialLookupParameters(input: unknown): readonly [string, string] {
  const parsed = lookupInput.safeParse(input);
  if (!parsed.success) throw new PasswordCodecUnavailableError();
  return [parsed.data.candidateTenantId, parsed.data.email];
}
export function requirePinnedEmailCollation(rows: unknown): void {
  const parsed = z
    .array(z.strictObject({ valid: z.literal(true) }))
    .length(1)
    .safeParse(rows);
  if (!parsed.success) throw new PasswordCodecUnavailableError();
}
export function requireUniqueCredentialCandidate<T>(rows: readonly T[]): T | null {
  if (rows.length > 1) throw new PasswordCodecUnavailableError();
  return rows[0] ?? null;
}

const revision = z
  .string()
  .regex(/^[1-9][0-9]*$/)
  .transform(BigInt);
const credentialRow = z.strictObject({
  user_id: z.uuid(),
  tenant_id: z.uuid(),
  email: z.string(),
  name: z.string(),
  user_enabled: z.boolean(),
  membership_id: z.uuid(),
  role: z.enum(['manager', 'supervisor', 'tenant_admin']),
  membership_enabled: z.boolean(),
  has_owner_grant: z.boolean(),
  config_version: revision,
  membership_revision: revision,
  auth_revision: revision,
  credential_revision: revision,
  encoded_hash: z.string(),
});
@Injectable()
export class PrivateCredentialCandidateLookup
  extends CredentialCandidateLookup
  implements OnModuleInit
{
  constructor(
    private readonly port: LocalCredentialLookupPort,
    private readonly registration: LocalCredentialLookupRegistration,
    private readonly readiness?: ReadinessPort,
  ) {
    super();
  }
  async onModuleInit(): Promise<void> {
    this.registration.registerCredentialLookup({
      collationCheckSql: emailCollationCheckSql,
      normalizeEmailSql,
      lookupSql: localCredentialLookupSql,
    });
    try {
      await this.port.checkEmailCollation();
    } catch (error) {
      // The lookup port reports both database unavailability and collation mismatch with this error.
      if (error instanceof DatabaseUnavailableError && (await this.readiness?.check()) === false) {
        return;
      }
      throw error;
    }
  }
  async lookup(
    input: Readonly<{ candidateTenantId: string; email: string }>,
    signal?: AbortSignal,
  ): Promise<CredentialLookupRecord | null> {
    credentialLookupParameters(input);
    const row = requireUniqueCredentialCandidate(await this.port.lookup(input, signal));
    if (row === null) return null;
    const parsed = credentialRow.safeParse(row);
    if (!parsed.success) throw new PasswordCodecUnavailableError();
    const value = parsed.data;
    return Object.freeze({
      tenantId: value.tenant_id,
      userId: value.user_id,
      membershipId: value.membership_id,
      userEnabled: value.user_enabled,
      membershipEnabled: value.membership_enabled,
      credentialRevision: value.credential_revision,
      authRevision: value.auth_revision,
      membershipRevision: value.membership_revision,
      encodedHash: value.encoded_hash,
    });
  }
}

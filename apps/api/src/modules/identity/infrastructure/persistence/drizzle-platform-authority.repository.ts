import {
  PlatformCredentialLookupPort,
  PlatformCredentialLookupRegistration,
} from '#platform/database/control-operation';
import { emailCollationCheckSql, normalizeEmailSql } from './credential-lookup.js';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import {
  PlatformControlDatabase,
  PlatformControlStatementRegistration,
  type PlatformControlScope,
} from '#platform/database/platform-control';
import { PlatformAuthorityFacade } from '../../application/platform-authority.js';
import { PasswordCodec } from '../../application/password-codec.js';
import type { PlatformPrincipalState } from '../../domain/platform-principals.js';
import { MembershipDeniedError } from '../../domain/memberships.js';

export const platformAuthorityCurrentStatement = `SELECT p.id AS principal_id, p.enabled,
  c.encoded_hash, p.credential_revision::text AS credential_revision,
  p.auth_revision::text AS auth_revision, g.enabled AS grant_enabled,
  g.grant_revision::text AS grant_revision
FROM identity.platform_principals p
JOIN identity.platform_credentials c ON c.principal_id = p.id
JOIN identity.platform_grants g ON g.principal_id = p.id AND g.role = 'platform_admin'
WHERE p.id = $1
LIMIT 2`;
export const platformCredentialLookupStatement = `SELECT p.id AS principal_id, p.enabled,
  c.encoded_hash, p.credential_revision::text AS credential_revision,
  p.auth_revision::text AS auth_revision, g.enabled AS grant_enabled,
  g.grant_revision::text AS grant_revision
FROM identity.platform_principals p
JOIN identity.platform_credentials c ON c.principal_id = p.id
JOIN identity.platform_grants g ON g.principal_id = p.id AND g.role = 'platform_admin'
WHERE lower(p.email COLLATE pg_catalog."und-x-icu") = lower($1::text COLLATE pg_catalog."und-x-icu")
LIMIT 2`;
const revision = z
  .string()
  .regex(/^[1-9][0-9]*$/)
  .transform((value) => BigInt(value));
const rowSchema = z.object({
  principal_id: z.uuid(),
  enabled: z.boolean(),
  encoded_hash: z.string(),
  credential_revision: revision,
  auth_revision: revision,
  grant_enabled: z.boolean(),
  grant_revision: revision,
});
@Injectable()
export class DrizzlePlatformAuthority extends PlatformAuthorityFacade implements OnModuleInit {
  private readonly proofs = new WeakMap<object, PlatformPrincipalState>();
  constructor(
    private readonly database: PlatformControlDatabase,
    private readonly registration: PlatformControlStatementRegistration,
    private readonly codec: PasswordCodec,
    private readonly lookup: PlatformCredentialLookupPort,
  ) {
    super();
  }
  onModuleInit(): void {
    this.registration.register(
      'identity.platform-authority.current',
      platformAuthorityCurrentStatement,
    );
  }
  async verifyPlatformCredential(
    input: Readonly<{ email: string; password: string }>,
    signal?: AbortSignal,
  ): Promise<object> {
    const command = { ...input };
    const rows = await this.lookup.lookup({ email: command.email }, signal);
    if (rows.length !== 1) throw new MembershipDeniedError();
    const row = rowSchema.parse(rows[0]);
    if (!row.enabled || !row.grant_enabled) throw new MembershipDeniedError();
    const result = await this.codec.verify(command.password, row.encoded_hash, signal);
    if (result !== 'matched' || signal?.aborted) throw new MembershipDeniedError();
    const proof = Object.freeze({});
    this.proofs.set(
      proof,
      Object.freeze({
        principalId: row.principal_id,
        enabled: row.enabled,
        hasUsableCredential: true,
        credentialRevision: row.credential_revision,
        authRevision: row.auth_revision,
        grantEnabled: row.grant_enabled,
        grantRevision: row.grant_revision,
      }),
    );
    return proof;
  }
  resolveCredential(proof: unknown): Readonly<{ principalId: string }> {
    return Object.freeze({ principalId: this.reference(proof).principalId });
  }
  async revalidateCredential(scope: PlatformControlScope, proof: unknown): Promise<void> {
    const expected = this.reference(proof);
    if (this.database.assertActive(scope).principalId !== expected.principalId)
      throw new MembershipDeniedError();
    const current = await this.findCurrent(scope);
    this.reference(proof);
    if (!current || !current.enabled || !current.grantEnabled || !current.hasUsableCredential)
      throw new MembershipDeniedError();
    if (
      current.credentialRevision !== expected.credentialRevision ||
      current.authRevision !== expected.authRevision ||
      current.grantRevision !== expected.grantRevision
    )
      throw new MembershipDeniedError();
  }
  consumeCredential(proof: unknown): void {
    this.reference(proof);
    if (typeof proof !== 'object' || proof === null) throw new MembershipDeniedError();
    this.proofs.delete(proof);
  }
  private reference(proof: unknown): PlatformPrincipalState {
    if (typeof proof !== 'object' || proof === null) throw new MembershipDeniedError();
    const reference = this.proofs.get(proof);
    if (!reference) throw new MembershipDeniedError();
    return reference;
  }
  async findCurrent(scope: PlatformControlScope): Promise<PlatformPrincipalState | null> {
    const binding = this.database.assertActive(scope);
    const rows = await this.database.execute(scope, 'identity.platform-authority.current', [
      binding.principalId,
    ]);
    this.database.assertActive(scope);
    if (rows.length === 0) return null;
    if (rows.length !== 1) throw new MembershipDeniedError();
    const row = rowSchema.parse(rows[0]);
    if (row.principal_id !== binding.principalId) throw new MembershipDeniedError();
    return Object.freeze({
      principalId: row.principal_id,
      enabled: row.enabled,
      hasUsableCredential: this.codec.supports(row.encoded_hash),
      credentialRevision: row.credential_revision,
      authRevision: row.auth_revision,
      grantEnabled: row.grant_enabled,
      grantRevision: row.grant_revision,
    });
  }
}

@Injectable()
export class PlatformCredentialRegistration implements OnModuleInit {
  constructor(private readonly registration: PlatformCredentialLookupRegistration) {}
  onModuleInit(): void {
    this.registration.registerPlatformCredentialLookup({
      collationCheckSql: emailCollationCheckSql,
      normalizeEmailSql,
      lookupSql: platformCredentialLookupStatement,
    });
  }
}

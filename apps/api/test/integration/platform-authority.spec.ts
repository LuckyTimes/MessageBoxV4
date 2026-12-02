import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';
import {
  PinnedPlatformStatements,
  PlatformScopeRegistry,
  PostgresPlatformControlDatabase,
} from '#platform/database/platform-control.adapter';
import {
  PinnedPlatformCredentialStatements,
  PostgresPlatformCredentialLookup,
} from '#platform/database/platform-lookup.adapter';
import {
  DrizzlePlatformAuthority,
  PlatformCredentialRegistration,
} from '../../src/modules/identity/infrastructure/persistence/drizzle-platform-authority.repository.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';

let fixture: DatabaseFixture;
let authority: DrizzlePlatformAuthority;
let runtime: Client;
let encoded: string;
const principals: string[] = [];
const password = 'synthetic-platform-password';
beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
  runtime = new Client({ connectionString: fixture.runtimeUrl });
  await runtime.connect();
  const codec = new PasswordCodecAdapter();
  encoded = await codec.hash(password);
  const statements = new PinnedPlatformStatements();
  const lookupStatements = new PinnedPlatformCredentialStatements();
  new PlatformCredentialRegistration(lookupStatements).onModuleInit();
  authority = new DrizzlePlatformAuthority(
    new PostgresPlatformControlDatabase(new PlatformScopeRegistry(), statements),
    statements,
    codec,
    new PostgresPlatformCredentialLookup(fixture.pool, lookupStatements),
  );
  authority.onModuleInit();
});
afterAll(async () => {
  await fixture.admin.query(
    'DELETE FROM identity.platform_grants WHERE principal_id=ANY($1::uuid[])',
    [principals],
  );
  await fixture.admin.query(
    'DELETE FROM identity.platform_credentials WHERE principal_id=ANY($1::uuid[])',
    [principals],
  );
  await fixture.admin.query('DELETE FROM identity.platform_principals WHERE id=ANY($1::uuid[])', [
    principals,
  ]);
  await runtime.end();
  await fixture.close();
});
async function seed() {
  const id = randomUUID();
  principals.push(id);
  const email = 'K' + id + '@example.test';
  await fixture.admin.query(
    'INSERT INTO identity.platform_principals(id,email,name,enabled,credential_revision,auth_revision) VALUES($1,$2,$3,true,1,1)',
    [id, email, 'Synthetic platform operator'],
  );
  await fixture.admin.query(
    'INSERT INTO identity.platform_credentials(principal_id,encoded_hash) VALUES($1,$2)',
    [id, encoded],
  );
  await fixture.admin.query(
    "INSERT INTO identity.platform_grants(principal_id,role,enabled,grant_revision) VALUES($1,'platform_admin',true,1)",
    [id],
  );
  return { id, email };
}
it('verifies an actual global platform credential with opaque proof and no public hash', async () => {
  const principal = await seed();
  const proof = await authority.verifyPlatformCredential({ email: principal.email, password });
  expect(Object.keys(proof)).toEqual([]);
  expect(authority.resolveCredential(proof)).toEqual({ principalId: principal.id });
});
it('uses the pinned database Unicode lowercase without creation email restrictions at lookup', async () => {
  const principal = await seed();
  const proof = await authority.verifyPlatformCredential({
    email: 'K' + principal.email.slice(1).toUpperCase(),
    password,
  });
  expect(authority.resolveCredential(proof).principalId).toBe(principal.id);
});
it('denies an incorrect password and an unknown principal without returning candidates', async () => {
  const principal = await seed();
  await expect(
    authority.verifyPlatformCredential({ email: principal.email, password: 'incorrect-synthetic' }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  await expect(
    authority.verifyPlatformCredential({ email: randomUUID() + '@example.test', password }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('denies a disabled principal even when credential and grant remain valid', async () => {
  const principal = await seed();
  await fixture.admin.query('UPDATE identity.platform_principals SET enabled=false WHERE id=$1', [
    principal.id,
  ]);
  await expect(
    authority.verifyPlatformCredential({ email: principal.email, password }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('denies a revoked platform grant without treating tenant roles as substitutes', async () => {
  const principal = await seed();
  await fixture.admin.query(
    'UPDATE identity.platform_grants SET enabled=false WHERE principal_id=$1',
    [principal.id],
  );
  await expect(
    authority.verifyPlatformCredential({ email: principal.email, password }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects fabricated and consumed private credential proofs', async () => {
  const principal = await seed();
  expect(() => {
    authority.resolveCredential({ principalId: principal.id });
  }).toThrow();
  const proof = await authority.verifyPlatformCredential({ email: principal.email, password });
  authority.consumeCredential(proof);
  expect(() => {
    authority.resolveCredential(proof);
  }).toThrow();
  expect(() => {
    authority.consumeCredential(proof);
  }).toThrow();
});
it('does not promote a valid password proof or copied fields into a control scope', async () => {
  const principal = await seed();
  const proof = await authority.verifyPlatformCredential({ email: principal.email, password });
  const copiedScope = { principalId: principal.id, operationId: randomUUID() };
  await expect(authority.findCurrent(copiedScope)).rejects.toThrow();
  await expect(authority.revalidateCredential(copiedScope, proof)).rejects.toThrow();
});
it('hides all platform identities and hashes from an unadmitted runtime checkout', async () => {
  await seed();
  const rows = await runtime.query<{ principals: number; credentials: number; grants: number }>(
    'SELECT (SELECT count(*)::int FROM identity.platform_principals) AS principals, (SELECT count(*)::int FROM identity.platform_credentials) AS credentials, (SELECT count(*)::int FROM identity.platform_grants) AS grants',
  );
  expect(rows.rows).toEqual([{ principals: 0, credentials: 0, grants: 0 }]);
});

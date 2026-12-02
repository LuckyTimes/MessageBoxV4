import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresTransactionRunner } from '#platform/database/transaction-runner.adapter';
import { ScopeRegistry, TenantDatabase } from '#platform/database/transaction';
import { requestA, createTestAdmissionRegistry } from '../fixtures/database.js';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseRuntime } from '#platform/database/database.module';
import {
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import { localSessionLookupSql } from '../../src/modules/identity/infrastructure/persistence/local-session-lookup.js';

const ids = {
  tenantA: randomUUID(),
  tenantB: randomUUID(),
  userA: randomUUID(),
  userB: randomUUID(),
  membershipA: randomUUID(),
  membershipB: randomUUID(),
  sessionA: randomUUID(),
  secondSessionA: randomUUID(),
  sessionB: randomUUID(),
};
const hashes = { first: randomBytes(32), second: randomBytes(32), foreign: randomBytes(32) };
interface LookupFixture {
  fixture: DatabaseFixture;
  runtime: DatabaseRuntime;
  repository: DrizzleLocalAuthRepository;
}
let state: LookupFixture | undefined;
function current(): LookupFixture {
  if (!state) throw new Error('Lookup fixture was not initialized');
  return state;
}
async function seedIdentity(fixture: DatabaseFixture): Promise<void> {
  await fixture.admin.query(
    `INSERT INTO identity.users(id,tenant_id,email,name,enabled)
     VALUES($1,$2,$3,'Synthetic lookup A',true),($4,$5,$6,'Synthetic lookup B',true)`,
    [
      ids.userA,
      ids.tenantA,
      ids.userA + '@example.invalid',
      ids.userB,
      ids.tenantB,
      ids.userB + '@example.invalid',
    ],
  );
  await fixture.admin.query(
    `INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision)
     VALUES($1,$2,$3,'manager',true,false,1,1,1),($4,$5,$6,'manager',true,false,1,1,1)`,
    [ids.membershipA, ids.tenantA, ids.userA, ids.membershipB, ids.tenantB, ids.userB],
  );
  await fixture.admin.query(
    `INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,
      credential_revision,auth_revision,membership_revision,row_version,expires_at)
     VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour'),
           ($7,$2,$3,$4,$8,$6,1,1,1,1,now()+interval '1 hour'),
           ($9,$10,$11,$12,$13,$6,1,1,1,1,now()+interval '1 hour')`,
    [
      ids.sessionA,
      ids.tenantA,
      ids.userA,
      ids.membershipA,
      hashes.first,
      Buffer.alloc(32, 4),
      ids.secondSessionA,
      hashes.second,
      ids.sessionB,
      ids.tenantB,
      ids.userB,
      ids.membershipB,
      hashes.foreign,
    ],
  );
}
function selector(tenantId: string, hash: Buffer) {
  return { candidateTenantId: tenantId, wholeCredentialSha256: hash.toString('hex') };
}

async function readWithLookupPolicy(): Promise<readonly { id: string }[]> {
  const pool = current().runtime.pool;
  const checkout = await pool.checkout(new AbortController().signal);
  try {
    await pool.verify(checkout);
    await checkout.client.query('BEGIN READ ONLY');
    await checkout.client.query(
      "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.lookup_tenant_id',$2,true),set_config('messagebox.lookup_credential_sha256',$3,true),set_config('messagebox.tenant_id',$2,true)",
      ['identity.session.lookup', ids.tenantA, hashes.first.toString('hex')],
    );
    const result = await checkout.client.query<{ id: string }>(
      'SELECT id FROM identity.local_auth_sessions',
    );
    return result.rows;
  } finally {
    await checkout.client.query('ROLLBACK');
    await pool.release(checkout);
  }
}

describe('actual generated local session lookup boundary', () => {
  beforeAll(async () => {
    const fixture = await openDatabaseFixture('generated');
    const runtime = new DatabaseRuntime(
      new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: fixture.runtimeUrl,
        PORT: 3000,
        CORS_ORIGINS: '',
      }),
    );
    const registration = new PinnedSessionLookupStatements();
    const port = new PostgresLocalSessionLookup(runtime.pool, registration);
    state = {
      fixture,
      runtime,
      repository: new DrizzleLocalAuthRepository(
        port,
        registration,
        new TenantDatabase(new ScopeRegistry()),
      ),
    };
    await seedIdentity(fixture);
  });

  afterAll(async () => {
    if (!state) return;
    await state.runtime.onApplicationShutdown();
    await state.fixture.admin.query(
      'DELETE FROM identity.local_auth_sessions WHERE id = ANY($1::uuid[])',
      [[ids.sessionA, ids.secondSessionA, ids.sessionB]],
    );
    await state.fixture.admin.query('DELETE FROM identity.memberships WHERE id = ANY($1::uuid[])', [
      [ids.membershipA, ids.membershipB],
    ]);
    await state.fixture.admin.query('DELETE FROM identity.users WHERE id = ANY($1::uuid[])', [
      [ids.userA, ids.userB],
    ]);
    await state.fixture.close();
  });

  it('returns only the exact tenant and whole-hash candidate with precise timestamps', async () => {
    const result = await current().repository.findCandidate(selector(ids.tenantA, hashes.first));

    expect(result?.id).toBe(ids.sessionA);
    expect(result?.tenant_id).toBe(ids.tenantA);
    expect(result?.expires_at).toMatch(/\.\d{6}Z$/);
    expect(result?.credential_revision).toBe(1n);
  });

  it('does not return another session in the same tenant for an unknown hash', async () => {
    await expect(
      current().repository.findCandidate(selector(ids.tenantA, Buffer.alloc(32, 0))),
    ).resolves.toBeNull();
  });

  it('does not resolve another tenant session from its correct hash', async () => {
    await expect(
      current().repository.findCandidate(selector(ids.tenantA, hashes.foreign)),
    ).resolves.toBeNull();
  });

  it('normalizes a UUID selector without changing its tenant identity', async () => {
    const result = await current().repository.findCandidate(
      selector(ids.tenantA.toUpperCase(), hashes.first),
    );

    expect(result?.id).toBe(ids.sessionA);
    expect(result?.tenant_id).toBe(ids.tenantA);
  });

  it('can subsequently look up tenant B without retaining tenant A selector settings', async () => {
    await current().repository.findCandidate(selector(ids.tenantA, hashes.first));
    const result = await current().repository.findCandidate(selector(ids.tenantB, hashes.foreign));

    expect(result?.id).toBe(ids.sessionB);
    expect(result?.tenant_id).toBe(ids.tenantB);
  });

  it('fails closed when no exact owner statement has been registered', async () => {
    const port = new PostgresLocalSessionLookup(
      current().runtime.pool,
      new PinnedSessionLookupStatements(),
    );

    await expect(port.lookup(selector(ids.tenantA, hashes.first))).rejects.toThrow(
      'Database is unavailable',
    );
  });

  it('rejects even a whitespace-altered statement instead of accepting arbitrary SQL', () => {
    const registration = new PinnedSessionLookupStatements();

    expect(() => {
      registration.registerSessionLookup(localSessionLookupSql + ' ');
    }).toThrow('Database is unavailable');
  });
  it('enforces the exact selector in RLS even without WHERE and with a stale tenant GUC', async () => {
    const rows = await readWithLookupPolicy();

    expect(rows).toEqual([{ id: ids.sessionA }]);
  });
  it('bounds lookup under pool saturation and recovers when checkouts return', async () => {
    const { runtime, repository } = current();
    const held = await Promise.all(
      Array.from({ length: 16 }, () => runtime.pool.checkout(new AbortController().signal)),
    );
    try {
      const started = performance.now();
      await expect(repository.findCandidate(selector(ids.tenantA, hashes.first))).rejects.toThrow(
        'Database is unavailable',
      );
      expect(performance.now() - started).toBeLessThan(1500);
    } finally {
      await Promise.all(held.map((checkout) => runtime.pool.release(checkout)));
    }
    await expect(
      repository.findCandidate(selector(ids.tenantA, hashes.first)),
    ).resolves.toMatchObject({ id: ids.sessionA });
  });

  it('denies nested control lookup inside a live tenant transaction on the same pool', async () => {
    const { runtime, repository } = current();
    const runner = new PostgresTransactionRunner(
      runtime.pool,
      new ScopeRegistry(),
      createTestAdmissionRegistry(),
    );

    await expect(
      runner.run(requestA, () => repository.findCandidate(selector(ids.tenantA, hashes.first))),
    ).rejects.toThrow('Database is unavailable');
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMessageboxFixture } from '../fixtures/messagebox.js';
import {
  openDatabaseFixture,
  mintTestAdmission,
  type DatabaseFixture,
} from '../fixtures/database.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import { CurrentIdentityFacade } from '../../src/modules/identity/application/memberships.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import {
  DrizzleMembershipRepositoryFactory,
  DrizzleIdentityChangeIntents,
} from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import {
  PrivateCredentialCandidateLookup,
  emailCollationCheckSql,
  requirePinnedEmailCollation,
} from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';

import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
} from '../../src/platform/database/control-operation.adapter.js';

describe('Identity storage under real tenant transaction fences', () => {
  const ids = createMessageboxFixture({
    runId: 'mb4-025-memberships',
    seed: 'MB4-025-DB',
    clockOrigin: '2026-11-09T00:00:00Z',
  });
  const tenants = new Set<string>();
  let fixture: DatabaseFixture;
  let identity: CurrentIdentityFacade;
  let journal: DrizzleIdentityChangeIntents;
  let encoded: string;

  function id(key: string): string {
    return ids.entity('A', 'identity-db', key).id;
  }
  function request(key: string, actor = 'owner1'): TransactionRequest {
    const tenantId = id(key + '-tenant');
    tenants.add(tenantId);
    return {
      admission: mintTestAdmission({ tenantId, actorId: id(key + '-' + actor) }),
      operationId: id(key + '-operation'),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId,
          resourceId: tenantId,
          mode: 'exclusive',
        },
      ],
    };
  }
  async function seed(key: string): Promise<void> {
    const tenantId = id(key + '-tenant');
    tenants.add(tenantId);
    await fixture.admin.query(
      'INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,$4,true),($5,$2,$6,$7,true)',
      [
        id(key + '-owner1'),
        tenantId,
        key + '-owner1@example.test',
        'First owner',
        id(key + '-owner2'),
        key + '-owner2@example.test',
        'Second owner',
      ],
    );
    await fixture.admin.query(
      "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'tenant_admin',true,true,1,1,1),($4,$2,$5,'tenant_admin',true,true,1,1,1)",
      [
        id(key + '-membership1'),
        tenantId,
        id(key + '-owner1'),
        id(key + '-membership2'),
        id(key + '-owner2'),
      ],
    );
    await fixture.admin.query(
      'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1),($5,$2,$6,$4,1)',
      [
        id(key + '-credential1'),
        tenantId,
        id(key + '-owner1'),
        encoded,
        id(key + '-credential2'),
        id(key + '-owner2'),
      ],
    );
  }
  async function intentCount(key: string): Promise<number> {
    const result = await fixture.admin.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM identity.change_intents WHERE tenant_id=$1',
      [id(key + '-tenant')],
    );
    return Number(result.rows[0]?.count);
  }

  beforeAll(async () => {
    fixture = await openDatabaseFixture('generated');
    const codec = new PasswordCodecAdapter();
    const registration = new PinnedCredentialLookupStatements();
    const lookup = new PrivateCredentialCandidateLookup(
      new PostgresLocalCredentialLookup(fixture.pool, registration),
      registration,
    );
    await lookup.onModuleInit();
    identity = new CurrentIdentityFacade(
      fixture.runner,
      new DrizzleMembershipRepositoryFactory(fixture.database, codec),
      codec,
      lookup,
    );
    journal = new DrizzleIdentityChangeIntents(fixture.database, fixture.runner);
    encoded = await codec.hash('synthetic-membership-password');
    const collation = await fixture.admin.query(emailCollationCheckSql);
    requirePinnedEmailCollation(collation.rows);
  });
  afterAll(async () => {
    for (const tenantId of tenants) {
      await fixture.admin.query('DELETE FROM identity.change_intent_receipts WHERE tenant_id=$1', [
        tenantId,
      ]);
      await fixture.admin.query('DELETE FROM identity.change_intents WHERE tenant_id=$1', [
        tenantId,
      ]);
      await fixture.admin.query('DELETE FROM identity.password_credentials WHERE tenant_id=$1', [
        tenantId,
      ]);
      await fixture.admin.query('DELETE FROM identity.memberships WHERE tenant_id=$1', [tenantId]);
      await fixture.admin.query('DELETE FROM identity.users WHERE tenant_id=$1', [tenantId]);
    }
    await fixture.close();
  });

  it('returns exact current batch and rejects a missing foreign tenant member', async () => {
    await seed('batch-a');
    await seed('batch-b');
    await fixture.runner.run(request('batch-a'), async (scope) => {
      const members = await identity.findMemberships(scope, {
        userIds: [id('batch-a-owner2'), id('batch-a-owner1')],
      });
      expect(members.map((member) => member.userId)).toEqual([
        id('batch-a-owner2'),
        id('batch-a-owner1'),
      ]);
      await expect(
        identity.findMemberships(scope, { userIds: [id('batch-a-owner1'), id('batch-b-owner1')] }),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    });
  });

  it('commits configuration and sanitized intent then acknowledges one named consumer', async () => {
    await seed('journal');
    await fixture.runner.run(request('journal'), async (scope) => {
      const result = await identity.updateMembership(scope, {
        userId: id('journal-owner1'),
        expectedConfigVersion: 1n,
        patch: { name: 'Updated' },
        password: null,
      });
      expect(result.configVersion).toBe(2n);
      expect(result.credentialRevision).toBe(1n);
      const pending = await journal.pending(scope, { consumer: 'realtime', limit: 100 });
      expect(pending).toHaveLength(1);
      const event = pending[0];
      if (!event) throw new Error('Expected sanitized intent');
      expect(Object.keys(event)).not.toContain('encodedHash');
      await journal.acknowledge(scope, { consumer: 'realtime', eventId: event.id });
      await journal.acknowledge(scope, { consumer: 'realtime', eventId: event.id });
      expect(await journal.pending(scope, { consumer: 'realtime', limit: 100 })).toEqual([]);
    });
    expect(await intentCount('journal')).toBe(1);
  });

  it('rejects stale credential update without partial mutation or journal', async () => {
    await seed('stale');
    await expect(
      fixture.runner.run(request('stale'), (scope) =>
        identity.updateMembership(scope, {
          userId: id('stale-owner1'),
          expectedConfigVersion: 0n,
          patch: { name: 'Never' },
          password: 'synthetic-new-password',
        }),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    expect(await intentCount('stale')).toBe(0);
    await fixture.runner.run(request('stale'), async (scope) => {
      expect(
        (await identity.findMembership(scope, { userId: id('stale-owner1') }))?.configVersion,
      ).toBe(1n);
    });
  });

  it('serializes concurrent owner disables so one eligible owner remains', async () => {
    await seed('owners');
    const results = await Promise.allSettled([
      fixture.runner.run(request('owners', 'owner1'), (scope) =>
        identity.updateMembership(scope, {
          userId: id('owners-owner1'),
          expectedConfigVersion: 1n,
          patch: { userEnabled: false },
        }),
      ),
      fixture.runner.run(request('owners', 'owner2'), (scope) =>
        identity.updateMembership(scope, {
          userId: id('owners-owner2'),
          expectedConfigVersion: 1n,
          patch: { userEnabled: false },
        }),
      ),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const remaining = await fixture.admin.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM identity.users WHERE tenant_id=$1 AND enabled',
      [id('owners-tenant')],
    );
    expect(remaining.rows[0]?.count).toBe('1');
  });

  it('rolls back credential revision and mandatory intent with the caller transaction', async () => {
    await seed('rollback');
    await expect(
      fixture.runner.run(request('rollback'), async (scope) => {
        await identity.updateMembership(scope, {
          userId: id('rollback-owner1'),
          expectedConfigVersion: 1n,
          patch: {},
          password: 'synthetic-updated-password',
        });
        throw new Error('synthetic post-mutation fault');
      }),
    ).rejects.toThrow('synthetic post-mutation fault');
    expect(await intentCount('rollback')).toBe(0);
    await fixture.runner.run(request('rollback'), async (scope) => {
      const member = await identity.findMembership(scope, { userId: id('rollback-owner1') });
      expect(member?.credentialRevision).toBe(1n);
      expect(member?.authRevision).toBe(1n);
    });
  });
  it('snapshots batch selectors before database awaits and rejects empty IDs', async () => {
    await seed('snapshot');
    await fixture.runner.run(request('snapshot'), async (scope) => {
      const userIds = [id('snapshot-owner1')];
      const result = identity.findMemberships(scope, { userIds });
      userIds[0] = id('snapshot-nonexistent');
      expect((await result)[0]?.userId).toBe(id('snapshot-owner1'));
      await expect(identity.findMemberships(scope, { userIds: [''] })).rejects.toMatchObject({
        code: 'ACCESS_DENIED',
      });
    });
  });

  it('uses the pinned Unicode lower expression for tenant-local email uniqueness', async () => {
    await seed('collation');
    const tenantId = id('collation-tenant');
    await fixture.admin.query(
      'INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,$4,true)',
      [id('collation-extra1'), tenantId, 'ÄЯ@example.test', 'Unicode'],
    );
    await expect(
      fixture.admin.query(
        'INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,$4,true)',
        [id('collation-extra2'), tenantId, 'äя@example.test', 'Unicode duplicate'],
      ),
    ).rejects.toMatchObject({ code: '23505' });
  });
  it('uses the closed same-pool credential lookup with tenant and Unicode isolation', async () => {
    await seed('lookup');
    await fixture.admin.query('UPDATE identity.users SET email=$1 WHERE id=$2', [
      'ÄЯ@example.test',
      id('lookup-owner1'),
    ]);
    const registration = new PinnedCredentialLookupStatements();
    const port = new PostgresLocalCredentialLookup(fixture.pool, registration);
    const lookup = new PrivateCredentialCandidateLookup(port, registration);
    await lookup.onModuleInit();
    const candidate = await lookup.lookup({
      candidateTenantId: id('lookup-tenant'),
      email: 'äя@example.test',
    });
    expect(candidate?.userId).toBe(id('lookup-owner1'));
    expect(candidate?.credentialRevision).toBe(1n);
    expect(
      await lookup.lookup({ candidateTenantId: id('other-tenant'), email: 'äя@example.test' }),
    ).toBeNull();
    expect(
      await lookup.lookup({ candidateTenantId: id('lookup-tenant'), email: ' äя@example.test' }),
    ).toBeNull();
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMessageboxFixture } from '../fixtures/messagebox.js';
import { openDatabaseFixture, mintTestAdmission } from '../fixtures/database.js';
import type { DatabaseFixture } from '../fixtures/database.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import { SendPolicy } from '../../src/modules/access/domain/groups-policy.js';
import {
  CryptoAccessRecordIds,
  DrizzleGrantsStateRepository,
} from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';

describe('Explicit Access initialization on generated PostgreSQL schema', () => {
  const ids = createMessageboxFixture({
    runId: 'mb4-028-initialization',
    seed: 'MB4-D10-1',
    clockOrigin: '2026-11-09T00:00:00Z',
  });
  const tenants = new Set<string>();
  let fixture: DatabaseFixture;
  let grants: DrizzleGrantsStateRepository;
  let facts: DrizzleCurrentAccessFacts;

  function id(key: string): string {
    return ids.entity('A', 'access-init', key).id;
  }
  function request(key: string, mode: 'shared' | 'exclusive' = 'exclusive'): TransactionRequest {
    const tenantId = id(key + '-tenant');
    tenants.add(tenantId);
    return {
      admission: mintTestAdmission({ tenantId, actorId: id(key + '-actor') }),
      operationId: id(key + '-operation'),
      locks: [{ rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode }],
    };
  }

  beforeAll(async () => {
    fixture = await openDatabaseFixture('generated');
    grants = new DrizzleGrantsStateRepository(
      fixture.runner,
      fixture.database,
      new CryptoAccessRecordIds(),
    );
    facts = new DrizzleCurrentAccessFacts(fixture.runner, fixture.database);
  });
  afterAll(async () => {
    const tenantIds = [...tenants];
    await fixture.admin.query(
      'DELETE FROM access.user_send_accounts WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query(
      'DELETE FROM access.user_send_policies WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query(
      'DELETE FROM access.account_assignment_states WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query(
      'DELETE FROM access.authority_revisions WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query('DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])', [
      tenantIds,
    ]);
    await fixture.close();
    ids.dispose();
  });

  it('initializes a complete batch with one final revision bump and one intent', async () => {
    const revision = await fixture.runner.run(request('batch'), async (scope) => {
      await grants.initializeTenant(scope, id('batch-state'));
      await grants.initializeAccount(scope, {
        id: id('batch-account-state'),
        accountId: id('batch-account'),
      });
      await grants.initializeUser(scope, {
        id: id('batch-user-state'),
        userId: id('batch-user'),
        policy: SendPolicy.create({ mode: 'selected', accountIds: [] }, []),
      });
      return grants.finalizeAuthorityChange(scope, {
        expectedRevision: 1,
        eventId: id('batch-event'),
      });
    });
    const result = await fixture.runner.run(request('batch', 'shared'), (scope) =>
      facts.find(scope, { userId: id('batch-user'), accountIds: [id('batch-account')] }),
    );
    const events = await fixture.admin.query<{ count: string; min: string; max: string }>(
      'SELECT count(*), min(access_revision), max(access_revision) FROM access.change_intents WHERE tenant_id=$1',
      [id('batch-tenant')],
    );

    expect(revision).toBe(2);
    expect(result).toMatchObject({
      status: 'found',
      facts: { accessRevision: 2, sendPolicy: { mode: 'selected', accountIds: [] } },
    });
    expect(events.rows[0]).toEqual({ count: '1', min: '2', max: '2' });
  });

  it('rejects an existing user state without replacing selected-empty by inherit', async () => {
    await fixture.runner.run(request('duplicate'), async (scope) => {
      await grants.initializeTenant(scope, id('duplicate-state'));
      await grants.initializeUser(scope, {
        id: id('duplicate-user-state'),
        userId: id('duplicate-user'),
        policy: SendPolicy.create({ mode: 'selected', accountIds: [] }, []),
      });
      await grants.finalizeAuthorityChange(scope, {
        expectedRevision: 1,
        eventId: id('duplicate-event'),
      });
    });
    await expect(
      fixture.runner.run(request('duplicate'), (scope) =>
        grants.initializeUser(scope, {
          id: id('duplicate-other-state'),
          userId: id('duplicate-user'),
          policy: SendPolicy.create({ mode: 'inherit' }, []),
        }),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const result = await fixture.runner.run(request('duplicate', 'shared'), (scope) =>
      facts.find(scope, { userId: id('duplicate-user'), accountIds: [] }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        accessRevision: 2,
        sendPolicy: { mode: 'selected', accountIds: [] },
      },
    });
  });

  it('rolls back all initialized state when final revision CAS fails', async () => {
    await expect(
      fixture.runner.run(request('rollback'), async (scope) => {
        await grants.initializeTenant(scope, id('rollback-state'));
        await grants.initializeUser(scope, {
          id: id('rollback-user-state'),
          userId: id('rollback-user'),
          policy: SendPolicy.create({ mode: 'inherit' }, []),
        });
        await grants.finalizeAuthorityChange(scope, {
          expectedRevision: 7,
          eventId: id('rollback-event'),
        });
      }),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const rows = await fixture.admin.query<{
      revisions: string;
      policies: string;
      intents: string;
    }>(
      'SELECT (SELECT count(*) FROM access.authority_revisions WHERE tenant_id=$1) AS revisions, (SELECT count(*) FROM access.user_send_policies WHERE tenant_id=$1) AS policies, (SELECT count(*) FROM access.change_intents WHERE tenant_id=$1) AS intents',
      [id('rollback-tenant')],
    );

    expect(rows.rows[0]).toEqual({ revisions: '0', policies: '0', intents: '0' });
  });

  it('restores an explicit selected account and finds all users selecting it', async () => {
    await fixture.runner.run(request('selection'), async (scope) => {
      await grants.initializeTenant(scope, id('selection-state'));
      await grants.initializeAccount(scope, {
        id: id('selection-account-state'),
        accountId: id('selection-account'),
      });
      await grants.initializeUser(scope, {
        id: id('selection-user-state'),
        userId: id('selection-user'),
        policy: SendPolicy.create({ mode: 'selected', accountIds: [id('selection-account')] }, [
          id('selection-account'),
        ]),
      });
      await grants.finalizeAuthorityChange(scope, {
        expectedRevision: 1,
        eventId: id('selection-event'),
      });
    });
    const result = await fixture.runner.run(request('selection', 'shared'), async (scope) => ({
      facts: await facts.find(scope, { userId: id('selection-user'), accountIds: [] }),
      users: await grants.findUsersSelectingAccount(scope, id('selection-account')),
      version: await grants.findUserConfig(scope, id('selection-user')),
    }));

    expect(result.facts).toMatchObject({
      status: 'found',
      facts: {
        sendPolicy: { mode: 'selected', accountIds: [id('selection-account')] },
        accountGroups: [],
      },
    });
    expect(result.users).toEqual([id('selection-user')]);
    expect(result.version).toBe(1);
  });

  it('fails initialization when selected account state exists only in another tenant', async () => {
    await fixture.runner.run(request('foreign-b'), async (scope) => {
      await grants.initializeTenant(scope, id('foreign-b-state'));
      await grants.initializeAccount(scope, {
        id: id('foreign-account-state'),
        accountId: id('foreign-account'),
      });
      await grants.finalizeAuthorityChange(scope, {
        expectedRevision: 1,
        eventId: id('foreign-b-event'),
      });
    });
    await expect(
      fixture.runner.run(request('foreign-a'), async (scope) => {
        await grants.initializeTenant(scope, id('foreign-a-state'));
        await grants.initializeUser(scope, {
          id: id('foreign-user-state'),
          userId: id('foreign-user'),
          policy: SendPolicy.create({ mode: 'selected', accountIds: [id('foreign-account')] }, [
            id('foreign-account'),
          ]),
        });
      }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });

    const rows = await fixture.admin.query<{ count: string }>(
      'SELECT count(*) FROM access.authority_revisions WHERE tenant_id=$1',
      [id('foreign-a-tenant')],
    );
    expect(rows.rows[0]?.count).toBe('0');
  });

  it('refuses initialization under a shared authority fence', async () => {
    await expect(
      fixture.runner.run(request('shared', 'shared'), (scope) =>
        grants.initializeTenant(scope, id('shared-state')),
      ),
    ).rejects.toThrow();
  });
});

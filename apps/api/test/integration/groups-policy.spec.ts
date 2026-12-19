import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';
import { PostgresGroupReferences } from '../../src/modules/messaging/infrastructure/persistence/group-references.query.js';
import { createMessageboxFixture } from '../fixtures/messagebox.js';
import { openDatabaseFixture, mintTestAdmission } from '../fixtures/database.js';
import type { DatabaseFixture } from '../fixtures/database.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';

describe('Access owning storage on generated PostgreSQL schema', () => {
  const ids = createMessageboxFixture({
    runId: 'mb4-028-generated-storage',
    seed: 'MB4-D10-1',
    clockOrigin: '2026-11-09T00:00:00Z',
  });
  const tenants = new Set<string>();
  let fixture: DatabaseFixture;
  let catalog: DrizzleGroupCatalogRepository;
  let facts: DrizzleCurrentAccessFacts;

  function id(key: string): string {
    return ids.entity('A', 'access-database', key).id;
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

  async function seedPolicy(key: string): Promise<string> {
    const tenantId = id(key + '-tenant');
    tenants.add(tenantId);
    await fixture.admin.query(
      'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
      [id(key + '-revision'), tenantId],
    );
    await fixture.admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode) VALUES($1,$2,$3,'selected')",
      [id(key + '-policy'), tenantId, id(key + '-user')],
    );
    return tenantId;
  }

  beforeAll(async () => {
    fixture = await openDatabaseFixture('generated');
    catalog = new DrizzleGroupCatalogRepository(fixture.runner, fixture.database);
    facts = new DrizzleCurrentAccessFacts(fixture.runner, fixture.database);
  });

  afterAll(async () => {
    const tenantIds = [...tenants];
    await fixture.admin.query(
      'DELETE FROM access.user_send_accounts WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query('DELETE FROM access.user_groups WHERE tenant_id=ANY($1::uuid[])', [
      tenantIds,
    ]);
    await fixture.admin.query('DELETE FROM access.account_groups WHERE tenant_id=ANY($1::uuid[])', [
      tenantIds,
    ]);
    await fixture.admin.query(
      'DELETE FROM access.user_send_policies WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query(
      'DELETE FROM access.account_assignment_states WHERE tenant_id=ANY($1::uuid[])',
      [tenantIds],
    );
    await fixture.admin.query('DELETE FROM access.groups WHERE tenant_id=ANY($1::uuid[])', [
      tenantIds,
    ]);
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

  it('creates a group in one tenant without exposing it through another tenant scope', async () => {
    const group = await fixture.runner.run(request('isolation-a'), (scope) =>
      catalog.create(scope, {
        id: id('isolated-group'),
        name: 'Allowed group',
        eventId: id('isolated-event'),
      }),
    );
    const foreign = await fixture.runner.run(request('isolation-b', 'shared'), (scope) =>
      catalog.find(scope, group.id),
    );

    expect(group.configVersion).toBe(1);
    expect(foreign).toBeNull();
  });

  it('checks group deletion references without overlapping queries on one connection', async () => {
    const references = new PostgresGroupReferences(fixture.runner, fixture.database);
    const groupId = id('delete-group');
    let pending = 0;
    let peak = 0;
    const original = Client.prototype.query;
    Client.prototype.query = new Proxy(original, {
      apply(query, client, args: unknown[]): unknown {
        const result: unknown = Reflect.apply(query, client, args);
        peak = Math.max(peak, ++pending);
        return Promise.resolve(result).finally(() => {
          pending -= 1;
        });
      },
    });
    try {
      await fixture.runner.run(request('delete'), async (scope) => {
        await catalog.create(scope, { id: groupId, name: 'Free', eventId: id('delete-create') });
        await catalog.preflightDelete(scope, { id: groupId, expectedVersion: 1 });
        await references.assertUnreferenced(scope, { groupId });
      });

      expect(peak).toBe(1);
    } finally {
      Client.prototype.query = original;
    }
  });

  it('renames with CAS and stages catalog intent without changing authorization revision', async () => {
    const tenantId = await seedPolicy('rename');
    await fixture.runner.run(request('rename'), (scope) =>
      catalog.create(scope, {
        id: id('rename-group'),
        name: 'Before',
        eventId: id('rename-created'),
      }),
    );
    const result = await fixture.runner.run(request('rename'), (scope) =>
      catalog.rename(scope, {
        id: id('rename-group'),
        name: 'After',
        expectedVersion: 1,
        eventId: id('rename-changed'),
      }),
    );
    const revision = await fixture.admin.query<{ access_revision: string }>(
      'SELECT access_revision FROM access.authority_revisions WHERE tenant_id=$1',
      [tenantId],
    );
    const events = await fixture.admin.query<{ count: string }>(
      'SELECT count(*) FROM access.change_intents WHERE tenant_id=$1',
      [tenantId],
    );

    expect(result).toEqual({
      changed: true,
      group: { id: id('rename-group'), name: 'After', configVersion: 2 },
    });
    expect(revision.rows[0]?.access_revision).toBe('1');
    expect(events.rows[0]?.count).toBe('2');
  });

  it('checks CAS before a same-name no-op and emits no intent for a valid no-op', async () => {
    await fixture.runner.run(request('noop'), (scope) =>
      catalog.create(scope, {
        id: id('noop-group'),
        name: 'Stable',
        eventId: id('noop-created'),
      }),
    );
    const result = await fixture.runner.run(request('noop'), (scope) =>
      catalog.rename(scope, {
        id: id('noop-group'),
        name: 'Stable',
        expectedVersion: 1,
        eventId: id('noop-valid'),
      }),
    );
    await expect(
      fixture.runner.run(request('noop'), (scope) =>
        catalog.rename(scope, {
          id: id('noop-group'),
          name: 'Stable',
          expectedVersion: 0,
          eventId: id('noop-stale'),
        }),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const events = await fixture.admin.query<{ count: string }>(
      'SELECT count(*) FROM access.change_intents WHERE tenant_id=$1',
      [id('noop-tenant')],
    );

    expect(result.changed).toBe(false);
    expect(events.rows[0]?.count).toBe('1');
  });

  it('permits exactly one concurrent rename from the same expected version', async () => {
    await fixture.runner.run(request('race'), (scope) =>
      catalog.create(scope, {
        id: id('race-group'),
        name: 'Before',
        eventId: id('race-created'),
      }),
    );
    const start = Promise.withResolvers<undefined>();
    const first = start.promise.then(() =>
      fixture.runner.run(request('race'), (scope) =>
        catalog.rename(scope, {
          id: id('race-group'),
          name: 'First',
          expectedVersion: 1,
          eventId: id('race-first'),
        }),
      ),
    );
    const second = start.promise.then(() =>
      fixture.runner.run(request('race'), (scope) =>
        catalog.rename(scope, {
          id: id('race-group'),
          name: 'Second',
          expectedVersion: 1,
          eventId: id('race-second'),
        }),
      ),
    );
    start.resolve(undefined);
    const outcomes = await Promise.allSettled([first, second]);
    const final = await fixture.runner.run(request('race', 'shared'), (scope) =>
      catalog.find(scope, id('race-group')),
    );

    expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const failure = outcomes.find((result) => result.status === 'rejected');
    const reason: unknown = failure?.reason;
    expect(reason).toMatchObject({ code: 'VERSION_CONFLICT' });
    expect(final?.configVersion).toBe(2);
  });

  it('rolls back the group and its mandatory intent when the transaction fails', async () => {
    await expect(
      fixture.runner.run(request('rollback'), async (scope) => {
        await catalog.create(scope, {
          id: id('rollback-group'),
          name: 'Never committed',
          eventId: id('rollback-event'),
        });
        throw new Error('Injected transaction failure');
      }),
    ).rejects.toThrow('Injected transaction failure');
    const rows = await fixture.admin.query<{ groups: string; intents: string }>(
      'SELECT (SELECT count(*) FROM access.groups WHERE tenant_id=$1) AS groups, (SELECT count(*) FROM access.change_intents WHERE tenant_id=$1) AS intents',
      [id('rollback-tenant')],
    );

    expect(rows.rows[0]).toEqual({ groups: '0', intents: '0' });
  });

  it('keeps explicit selected-empty and observed empty groups in current facts', async () => {
    const tenantId = await seedPolicy('empty');
    await fixture.admin.query(
      'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) VALUES($1,$2,$3)',
      [id('empty-account-state'), tenantId, id('empty-account')],
    );
    const result = await fixture.runner.run(request('empty', 'shared'), (scope) =>
      facts.find(scope, { userId: id('empty-user'), accountIds: [id('empty-account')] }),
    );

    expect(result).toEqual({
      status: 'found',
      facts: {
        tenantId,
        userId: id('empty-user'),
        accessRevision: 1,
        configVersion: 1,
        userGroupIds: [],
        sendPolicy: { mode: 'selected', accountIds: [] },
        accountGroups: [{ accountId: id('empty-account'), configVersion: 1, groupIds: [] }],
      },
    });
  });

  it('returns missing for the whole projection when a requested account state is absent', async () => {
    await seedPolicy('missing-account');
    const result = await fixture.runner.run(request('missing-account', 'shared'), (scope) =>
      facts.find(scope, {
        userId: id('missing-account-user'),
        accountIds: [id('unknown-account')],
      }),
    );

    expect(result).toEqual({ status: 'missing' });
  });

  it('rejects duplicate account IDs instead of silently truncating the current-facts request', async () => {
    await expect(
      fixture.runner.run(request('duplicate', 'shared'), (scope) =>
        facts.find(scope, {
          userId: id('duplicate-user'),
          accountIds: [id('duplicate-account'), id('duplicate-account')],
        }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('rejects a forged or completed scope rather than reading retained tenant facts', async () => {
    const scope = await fixture.runner.run(request('scope', 'shared'), async (current) => {
      await expect(
        facts.find({ ...current }, { userId: id('scope-user'), accountIds: [] }),
      ).rejects.toThrow();
      return current;
    });

    await expect(facts.find(scope, { userId: id('scope-user'), accountIds: [] })).rejects.toThrow();
  });
});

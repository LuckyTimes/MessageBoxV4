import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CurrentGroupsCatalogFacade } from '../../src/modules/access/application/current-groups-catalog.facade.js';
import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { CryptoAccessRecordIds } from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';
import { ManageGroupsUseCase } from '../../src/modules/administration/application/manage-groups.use-case.js';

let fixture: AccessFixture;
let catalog: CurrentGroupsCatalogFacade;
let management: ManageGroupsUseCase;
const tenants: string[] = [];

beforeAll(async () => {
  fixture = await openAccessFixture();
  catalog = new CurrentGroupsCatalogFacade(
    fixture.services.facade,
    new DrizzleGroupCatalogRepository(fixture.services.runner, fixture.services.database),
    new CryptoAccessRecordIds(),
  );
  management = new ManageGroupsUseCase(fixture.services.facade, catalog);
});
afterAll(async () => {
  await fixture.database.admin.query(
    'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.database.admin.query('DELETE FROM access.groups WHERE tenant_id=ANY($1::uuid[])', [
    tenants,
  ]);
  await fixture.close();
});
async function seed(role: 'tenant_admin' | 'manager' = 'tenant_admin'): Promise<AccessScenario> {
  const scenario = await fixture.seed({ role, actorOwner: false });
  tenants.push(scenario.tenantId);
  return scenario;
}
function context(scope: TransactionScope, proof: object): Promise<object> {
  return fixture.services.facade.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
}
async function create(scenario: AccessScenario, name = 'Support') {
  return fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const result = await management.execute(scope, await context(scope, proof), {
      operation: 'group_create',
      name,
    });
    if (result.operation !== 'group_create') throw new Error('Unexpected management result');
    return result.group;
  });
}
async function counts(tenantId: string): Promise<readonly number[]> {
  const result = await fixture.database.admin.query<{
    groups: number;
    intents: number;
    revision: number;
  }>(
    'SELECT (SELECT count(*)::int FROM access.groups WHERE tenant_id=$1) AS groups, (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS intents, access_revision::int AS revision FROM access.authority_revisions WHERE tenant_id=$1',
    [tenantId],
  );
  return result.rows.flatMap((row) => [row.groups, row.intents, row.revision]);
}

it('lists the admitted tenant catalog in database name/id order for an ordinary admin under a shared fence', async () => {
  const scenario = await seed();
  const foreign = await seed();
  const group = await create(scenario);
  const tied = await create(scenario);
  const first = await create(scenario, 'Alpha');
  const second = await create(scenario, 'Beta');
  await create(foreign, 'Foreign');
  const result = await fixture.run(scenario, 'shared', async (scope, proof) =>
    management.execute(scope, await context(scope, proof), { operation: 'group_list' }),
  );

  expect(group).toMatchObject({ name: 'Support', configVersion: 1 });
  const ties = [group.id, tied.id].sort().map((id) => ({ id, name: 'Support', configVersion: 1 }));
  expect(result).toEqual({ operation: 'group_list', groups: [first, second, ...ties] });
  expect(await counts(scenario.tenantId)).toEqual([4, 4, 1]);
});
it('renames with CAS and a catalog intent while preserving authority revision and no-op semantics', async () => {
  const scenario = await seed();
  const group = await create(scenario);
  const renamed = await fixture.run(scenario, 'exclusive', async (scope, proof) =>
    management.execute(scope, await context(scope, proof), {
      operation: 'group_rename',
      id: group.id,
      name: 'Sales',
      expectedVersion: 1,
    }),
  );
  const unchanged = await fixture.run(scenario, 'exclusive', async (scope, proof) =>
    management.execute(scope, await context(scope, proof), {
      operation: 'group_rename',
      id: group.id,
      name: 'Sales',
      expectedVersion: 2,
    }),
  );

  expect(renamed).toEqual({
    operation: 'group_rename',
    changed: true,
    group: { ...group, name: 'Sales', configVersion: 2 },
  });
  expect(unchanged).toEqual({ ...renamed, changed: false });
  expect(await counts(scenario.tenantId)).toEqual([1, 2, 1]);
});
it('rejects stale CAS even for an unchanged name without producing a new intent', async () => {
  const scenario = await seed();
  const group = await create(scenario);
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) =>
      management.execute(scope, await context(scope, proof), {
        operation: 'group_rename',
        id: group.id,
        name: group.name,
        expectedVersion: 2,
      }),
    ),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });

  expect(await counts(scenario.tenantId)).toEqual([1, 1, 1]);
});
it('denies a real manager context before any catalog write', async () => {
  const scenario = await seed('manager');

  await expect(create(scenario)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await counts(scenario.tenantId)).toEqual([0, 0, 1]);
});
it('rejects both a forged token and a genuine permission for the wrong operation at the catalog boundary', async () => {
  const scenario = await seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const permission = await fixture.services.facade.authorizeAdministration(
      scope,
      await context(scope, proof),
      {
        operation: 'group_list',
        targetUserIds: [],
      },
    );
    await expect(catalog.create(scope, permission, { name: 'Denied' })).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    await expect(catalog.create(scope, {}, { name: 'Denied' })).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });

  expect(await counts(scenario.tenantId)).toEqual([0, 0, 1]);
});
it('does not accept a genuine catalog permission reused in another tenant transaction', async () => {
  const scenario = await seed();
  const foreign = await seed();
  const permission = await fixture.run(scenario, 'exclusive', async (scope, proof) =>
    fixture.services.facade.authorizeAdministration(scope, await context(scope, proof), {
      operation: 'group_create',
      targetUserIds: [],
    }),
  );

  await expect(
    fixture.run(foreign, 'exclusive', (scope) =>
      catalog.create(scope, permission, { name: 'Denied' }),
    ),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await counts(foreign.tenantId)).toEqual([0, 0, 1]);
});
it('revalidates membership at the catalog boundary and rolls back all staged catalog writes', async () => {
  const scenario = await seed();
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const current = await context(scope, proof);
      const permission = await fixture.services.facade.authorizeAdministration(scope, current, {
        operation: 'group_create',
        targetUserIds: [],
      });
      await catalog.create(scope, permission, { name: 'Rolled back' });
      await fixture.services.identity.updateMembership(scope, {
        userId: scenario.actorId,
        expectedConfigVersion: 1n,
        patch: { membershipEnabled: false },
      });
      await catalog.create(scope, permission, { name: 'Denied' });
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });

  expect(await counts(scenario.tenantId)).toEqual([0, 0, 1]);
});
it('snapshots the management command before authorization awaits', async () => {
  const scenario = await seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const current = await context(scope, proof);
    const command = { operation: 'group_create' as const, name: 'Original' };
    const pending = management.execute(scope, current, command);
    command.name = 'Mutated';

    expect(await pending).toMatchObject({ operation: 'group_create', group: { name: 'Original' } });
  });
});
it('returns the same unavailable error for a foreign group ID without modifying either tenant', async () => {
  const scenario = await seed();
  const foreign = await seed();
  const group = await create(foreign);

  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) =>
      management.execute(scope, await context(scope, proof), {
        operation: 'group_rename',
        id: group.id,
        name: 'Denied',
        expectedVersion: 1,
      }),
    ),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  expect(await counts(scenario.tenantId)).toEqual([0, 0, 1]);
  expect(await counts(foreign.tenantId)).toEqual([1, 1, 1]);
});
it('rejects catalog creation when the admitted scope only holds a shared fence', async () => {
  const scenario = await seed();

  await expect(
    fixture.run(scenario, 'shared', async (scope, proof) =>
      management.execute(scope, await context(scope, proof), {
        operation: 'group_create',
        name: 'Denied',
      }),
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  expect(await counts(scenario.tenantId)).toEqual([0, 0, 1]);
});

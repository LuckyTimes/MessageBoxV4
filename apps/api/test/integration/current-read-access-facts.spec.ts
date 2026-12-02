import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessGrantsFixture, type AccessGrantsFixture } from '../fixtures/access-grants.js';
import { DrizzleCurrentReadAccessFacts } from '../../src/modules/access/infrastructure/current-read-access-facts.js';

let fixture: AccessGrantsFixture;
let facts: DrizzleCurrentReadAccessFacts;
beforeAll(async () => {
  fixture = await openAccessGrantsFixture('mb4-028-full-read-facts');
  facts = new DrizzleCurrentReadAccessFacts(fixture.database.runner, fixture.database.database);
});
afterAll(async () => {
  await fixture.close();
});

async function seedIntersection(key: string, count: number): Promise<readonly string[]> {
  await fixture.seed(key);
  const tenantId = fixture.id(key + '-tenant');
  const groupIds = [fixture.id(key + '-group-one'), fixture.id(key + '-group-two')];
  const accountIds = Array.from({ length: count }, (_, index) =>
    fixture.id(key + '-full-account-' + String(index)),
  );
  const stateIds = accountIds.map((id) => fixture.id(id + '-state'));
  await fixture.database.admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) SELECT id,$1,account_id FROM unnest($2::uuid[],$3::uuid[]) AS data(id,account_id)',
    [tenantId, stateIds, accountIds],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4),($5,$2,$3,$6)',
    [
      fixture.id(key + '-ug1'),
      tenantId,
      fixture.id(key + '-user-one'),
      groupIds[0],
      fixture.id(key + '-ug2'),
      groupIds[1],
    ],
  );
  const assignmentIds = accountIds.flatMap((id) => [
    fixture.id(id + '-ag1'),
    fixture.id(id + '-ag2'),
  ]);
  const assignedAccounts = accountIds.flatMap((id) => [id, id]);
  const assignedGroups = accountIds.flatMap(() => groupIds);
  await fixture.database.admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) SELECT id,$1,account_id,group_id FROM unnest($2::uuid[],$3::uuid[],$4::uuid[]) AS data(id,account_id,group_id)',
    [tenantId, assignmentIds, assignedAccounts, assignedGroups],
  );
  return Object.freeze(accountIds);
}
function read(key: string, userId = fixture.id(key + '-user-one')) {
  return fixture.database.runner.run(fixture.request(key, 'shared'), (scope) =>
    facts.find(scope, userId),
  );
}

function requireFound(result: Awaited<ReturnType<DrizzleCurrentReadAccessFacts['find']>>) {
  if (result.status !== 'found') throw new Error('Expected complete facts');
  return result.facts;
}

it('returns every one of 102 intersecting accounts without duplicate rows or a 100-account cap', async () => {
  const accountIds = await seedIntersection('large', 102);
  const result = await read('large');

  expect(result).toEqual({
    status: 'found',
    facts: {
      tenantId: fixture.id('large-tenant'),
      userId: fixture.id('large-user-one'),
      configVersion: 1,
      accessRevision: 2,
      userGroupIds: [fixture.id('large-group-one'), fixture.id('large-group-two')].sort(),
      permittedAccountIds: [...accountIds].sort(),
      accountGroups: [...accountIds].sort().map((accountId) => ({
        accountId,
        groupIds: [fixture.id('large-group-one'), fixture.id('large-group-two')].sort(),
      })),
    },
  });
  expect(Object.isFrozen(result)).toBe(true);
  const current = requireFound(result);
  expect(current.permittedAccountIds).toHaveLength(102);
  expect(current.permittedAccountIds).not.toContain(fixture.id('large-account'));
  expect(Object.isFrozen(current)).toBe(true);
  expect(Object.isFrozen(current.userGroupIds)).toBe(true);
  expect(Object.isFrozen(current.permittedAccountIds)).toBe(true);
});
it('isolates foreign user and account facts and never treats a selected send account as a read intersection', async () => {
  const local = await seedIntersection('local', 1);
  await seedIntersection('foreign', 1);

  expect(await read('local')).toMatchObject({
    status: 'found',
    facts: { permittedAccountIds: local },
  });
  expect(await read('local', fixture.id('foreign-user-one'))).toEqual({ status: 'missing' });
  expect(await read('local', fixture.id('local-user-two'))).toMatchObject({
    status: 'found',
    facts: { userGroupIds: [], permittedAccountIds: [] },
  });
});
it('distinguishes explicit empty access state from a missing user policy or tenant revision', async () => {
  await fixture.seed('empty');

  expect(await read('empty')).toMatchObject({
    status: 'found',
    facts: { configVersion: 1, accessRevision: 2, userGroupIds: [], permittedAccountIds: [] },
  });
  expect(await read('empty', fixture.id('unknown-user'))).toEqual({ status: 'missing' });
  await fixture.database.admin.query('DELETE FROM access.authority_revisions WHERE tenant_id=$1', [
    fixture.id('empty-tenant'),
  ]);
  expect(await read('empty')).toEqual({ status: 'missing' });
});
it('rejects copied and closed scopes instead of treating them as valid empty state', async () => {
  await fixture.seed('scope');
  const saved = await fixture.database.runner.run(
    fixture.request('scope', 'shared'),
    async (scope) => {
      await expect(facts.find({ ...scope }, fixture.id('scope-user-one'))).rejects.toMatchObject({
        code: 'DEPENDENCY_UNAVAILABLE',
      });
      return scope;
    },
  );

  await expect(facts.find(saved, fixture.id('scope-user-one'))).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
  await expect(
    fixture.database.runner.run({ ...fixture.request('scope'), locks: [] }, (scope) =>
      facts.find(scope, fixture.id('scope-user-one')),
    ),
  ).rejects.toMatchObject({ code: 'TRANSACTION_BUSY' });
});

it('preserves each account group relation without a cross product and includes groups not assigned to the requesting user', async () => {
  await seedIntersection('mapping', 2);
  const tenantId = fixture.id('mapping-tenant');
  const first = fixture.id('mapping-full-account-0');
  const second = fixture.id('mapping-full-account-1');
  const firstGroup = fixture.id('mapping-group-one');
  const secondGroup = fixture.id('mapping-group-two');
  await fixture.database.admin.query(
    'DELETE FROM access.account_groups WHERE tenant_id=$1 AND ((account_id=$2 AND group_id=$3) OR (account_id=$4 AND group_id=$5))',
    [tenantId, first, secondGroup, second, firstGroup],
  );
  await fixture.database.admin.query(
    'DELETE FROM access.user_groups WHERE tenant_id=$1 AND group_id=$2',
    [tenantId, secondGroup],
  );
  const current = requireFound(await read('mapping'));

  expect(current.accountGroups).toEqual(
    [
      { accountId: first, groupIds: [firstGroup] },
      { accountId: second, groupIds: [secondGroup] },
    ].sort((left, right) => left.accountId.localeCompare(right.accountId)),
  );
  expect(current.permittedAccountIds).toEqual([first]);
  expect(Object.isFrozen(current.accountGroups)).toBe(true);
  expect(
    current.accountGroups.every(
      (assignment) => Object.isFrozen(assignment) && Object.isFrozen(assignment.groupIds),
    ),
  ).toBe(true);
  const noUserGroups = requireFound(await read('mapping', fixture.id('mapping-user-two')));
  expect(noUserGroups.accountGroups).toEqual(current.accountGroups);
  expect(noUserGroups.permittedAccountIds).toEqual([]);
});

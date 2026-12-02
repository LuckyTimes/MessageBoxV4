import { contactGroupGrants } from '../fixtures/contact-group-grants.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';

let fixture: AccessFixture;
beforeAll(async () => {
  fixture = await openAccessFixture();
});
afterAll(async () => {
  await fixture.close();
});

async function withPlan(scenario: AccessScenario) {
  return fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const plan = await fixture.services.read.create(scope, context);
    return { scope, context, plan, facts: await fixture.services.read.revalidate(scope, plan) };
  });
}
async function seedGroups(scenario: AccessScenario, count: number): Promise<readonly string[]> {
  const groupId = randomUUID();
  const accountIds = Array.from({ length: count }, () => randomUUID());
  await fixture.database.admin.query(
    'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
    [groupId, scenario.tenantId, 'Visible'],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), scenario.tenantId, scenario.actorId, groupId],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) SELECT gen_random_uuid(),$1,id FROM unnest($2::uuid[]) id',
    [scenario.tenantId, accountIds],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) SELECT gen_random_uuid(),$1,id,$3 FROM unnest($2::uuid[]) id',
    [scenario.tenantId, accountIds, groupId],
  );
  return accountIds;
}
it('keeps more than one hundred grant-matched accounts without imposing list pagination', async () => {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  const accountIds = await seedGroups(scenario, 137);
  const result = await withPlan(scenario);
  expect(result.facts.permittedAccountIds).toEqual([...accountIds].sort());
  expect(result.facts.isTenantAdmin).toBe(false);
  expect(result.facts.userGroupIds).toHaveLength(1);
  expect(Object.keys(result.plan)).toEqual([]);
  expect(Object.isFrozen(result.facts.permittedAccountIds)).toBe(true);
});
it('retains administrator read policy for a valid administrator without owner grant', async () => {
  const scenario = await fixture.seed({ role: 'tenant_admin', actorOwner: false });
  expect((await withPlan(scenario)).facts.isTenantAdmin).toBe(true);
});
it('preserves a valid empty access projection and selected-empty without granting send', async () => {
  const scenario = await fixture.seed();
  const result = await withPlan(scenario);
  expect(result.facts).toMatchObject({
    isTenantAdmin: true,
    userGroupIds: [],
    permittedAccountIds: [],
    accessRevision: 1,
  });
});
it('does not leak account-group intersections from another tenant', async () => {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  const foreign = await fixture.seed();
  await seedGroups(foreign, 3);
  expect((await withPlan(scenario)).facts.permittedAccountIds).toEqual([]);
});
it('denies missing explicit access state rather than inferring an empty grant', async () => {
  const scenario = await fixture.seed();
  await fixture.database.admin.query('DELETE FROM access.user_send_policies WHERE tenant_id=$1', [
    scenario.tenantId,
  ]);
  await expect(withPlan(scenario)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects raw parameter DTOs and copied scope instead of accepting them as plans', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const plan = await fixture.services.read.create(scope, context);
    const facts = await fixture.services.read.revalidate(scope, plan);
    await expect(fixture.services.read.revalidate(scope, facts)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    await expect(fixture.services.read.revalidate({ ...scope }, plan)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('rejects a registered read plan after scope closure and in a later scope', async () => {
  const scenario = await fixture.seed();
  const result = await withPlan(scenario);
  await expect(fixture.services.read.revalidate(result.scope, result.plan)).rejects.toBeInstanceOf(
    Error,
  );
  await fixture.run(scenario, 'shared', async (scope) => {
    await expect(fixture.services.read.revalidate(scope, result.plan)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('rechecks membership after awaiting before returning read parameters', async () => {
  const scenario = await fixture.seed();
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const plan = await fixture.services.read.create(scope, context);
      await fixture.services.identity.updateMembership(scope, {
        userId: scenario.actorId,
        expectedConfigVersion: 1n,
        patch: { membershipEnabled: false },
      });
      await fixture.services.read.revalidate(scope, plan);
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});

function contactGrants() {
  return contactGroupGrants(fixture.services);
}
async function authorizeGroup(scenario: AccessScenario, request: { groupId?: string | null }) {
  return fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const grants = contactGrants();
    const grant = await grants.authorize(scope, context, request);
    return grants.revalidate(scope, grant);
  });
}
it('allows administrator explicit null and empty catalog without granting a fake group', async () => {
  const scenario = await fixture.seed();
  expect((await authorizeGroup(scenario, { groupId: null })).groupId).toBeNull();
  expect((await authorizeGroup(scenario, {})).groupId).toBeNull();
});
it('rejects manager null and an empty eligible catalog', async () => {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  await expect(authorizeGroup(scenario, { groupId: null })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  await expect(authorizeGroup(scenario, {})).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('chooses the first eligible name ordered group and rejects a foreign explicit group', async () => {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  await seedGroups(scenario, 0);
  const expected = (await withPlan(scenario)).facts.userGroupIds[0];
  expect((await authorizeGroup(scenario, {})).groupId).toBe(expected);
  const foreign = await fixture.seed();
  await seedGroups(foreign, 0);
  const foreignGroup = (await withPlan(foreign)).facts.userGroupIds[0];
  await expect(authorizeGroup(scenario, { groupId: foreignGroup })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('binds create-contact grants to their exact live scope and rejects parameter reconstruction', async () => {
  const scenario = await fixture.seed();
  const grants = contactGrants();
  const captured = await fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const grant = await grants.authorize(scope, context, {});
    const checked = await grants.revalidate(scope, grant);
    await expect(grants.revalidate(scope, checked)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    await expect(grants.revalidate({ ...scope }, grant)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    return { scope, grant };
  });
  await expect(grants.revalidate(captured.scope, captured.grant)).rejects.toThrow();
});

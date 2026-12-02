import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openTenantInfrastructureFixture,
  type TenantInfrastructureFixture,
  type InfrastructureScenario,
} from '../fixtures/tenant-infrastructure.js';

let fixture: TenantInfrastructureFixture;
beforeAll(async () => {
  fixture = await openTenantInfrastructureFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
});
async function zeroScenario(): Promise<InfrastructureScenario> {
  const scenario = await fixture.seed();
  fixture.change(scenario, { accountGeneration: 0, configRevision: 0 });
  return scenario;
}

it('ZG01 resolves exact zero facts from a genuine owning fixture and live scope', async () => {
  const scenario = await zeroScenario();
  await fixture.run(scenario, async (scope, context) => {
    const handle = await fixture.resolve(scope, context, scenario);
    const identity = await fixture.facade.revalidate(scope, handle);
    expect(identity).toMatchObject({
      tenantId: scenario.tenantId,
      namespaceId: scenario.tenantId,
      actorUserId: scenario.actorId,
      accountId: scenario.accountId,
      accountGeneration: 0,
      configRevision: 0,
      resourceRevision: 1,
    });
    expect(identity.key).toContain('/0/cache/');
    expect(Object.keys(handle)).toEqual([]);
  });
});
it('ZG02 rejects stale generation zero before fresh generation one proof supersession', async () => {
  const scenario = await zeroScenario();
  await fixture.run(scenario, async (scope, context) => {
    const old = await fixture.resolve(scope, context, scenario);
    const before = await fixture.facade.revalidate(scope, old);
    fixture.change(scenario, { accountGeneration: 1 });
    await expect(fixture.facade.revalidate(scope, old)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    const fresh = await fixture.resolve(scope, context, scenario);
    const after = await fixture.facade.revalidate(scope, fresh);
    expect(after.accountGeneration).toBe(1);
    expect(after.configRevision).toBe(0);
    expect(after.key).not.toBe(before.key);
  });
});
it('ZG03 rejects stale config zero and retains exact generation zero on fresh proof', async () => {
  const scenario = await zeroScenario();
  await fixture.run(scenario, async (scope, context) => {
    const old = await fixture.resolve(scope, context, scenario);
    const before = await fixture.facade.revalidate(scope, old);
    fixture.change(scenario, { configRevision: 1 });
    await expect(fixture.facade.revalidate(scope, old)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    const fresh = await fixture.resolve(scope, context, scenario);
    const after = await fixture.facade.revalidate(scope, fresh);
    expect(after.accountGeneration).toBe(0);
    expect(after.configRevision).toBe(1);
    expect(after.key).not.toBe(before.key);
  });
});
it('ZG04 rechecks the current owner after awaited zero facts become stale', async () => {
  const scenario = await zeroScenario();
  await fixture.run(scenario, async (scope, context) => {
    const original = await fixture.issue(scope, scenario);
    fixture.afterCurrent = () => {
      fixture.change(scenario, { accountGeneration: 1, configRevision: 1 });
    };
    await expect(
      fixture.facade.resolve(scope, context, original, fixture.facts(scenario)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('ZG05 zero data and a closed original handle never become fresh scope authority', async () => {
  const scenario = await zeroScenario();
  const saved = await fixture.run(scenario, async (scope, context) => {
    const handle = await fixture.resolve(scope, context, scenario);
    return { scope, handle, identity: await fixture.facade.revalidate(scope, handle) };
  });
  await expect(fixture.facade.revalidate(saved.scope, saved.handle)).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
  const copied: unknown = JSON.parse(JSON.stringify(saved.identity));
  await fixture.run(scenario, async (scope) => {
    await expect(fixture.facade.revalidate(scope, copied)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    await expect(fixture.facade.revalidate(scope, saved.handle)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
});

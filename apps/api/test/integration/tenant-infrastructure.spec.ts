import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openTenantInfrastructureFixture,
  type TenantInfrastructureFixture,
} from '../fixtures/tenant-infrastructure.js';

let fixture: TenantInfrastructureFixture;
beforeAll(async () => {
  fixture = await openTenantInfrastructureFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
});

it('resolves a current owning fixture proof under genuine local authority', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const handle = await fixture.resolve(scope, context, scenario);
    const identity = await fixture.facade.revalidate(scope, handle);
    expect(identity).toMatchObject({ tenantId: scenario.tenantId, namespaceId: scenario.tenantId });
    expect(identity.key).toContain('mb4-infra-v1/');
    expect(Object.isFrozen(identity)).toBe(true);
    expect(Object.keys(handle)).toEqual([]);
  });
});
it('fails closed when no producer is registered', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const proof = await fixture.issue(scope, scenario);
    await expect(
      fixture.newFacade().resolve(scope, context, proof, fixture.facts(scenario)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects a second producer without replacing the first', () => {
  expect(() => {
    fixture.facade.registerProducer(fixture);
  }).toThrow();
});
it('rejects forged resource facts presented as a proof', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    await expect(
      fixture.facade.resolve(scope, context, fixture.facts(scenario), fixture.facts(scenario)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects a spread copy of a genuine proof', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const proof = await fixture.issue(scope, scenario);
    await expect(
      fixture.facade.resolve(scope, context, { ...proof }, fixture.facts(scenario)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects a handle owned by another resolver instance', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const handle = await fixture.resolve(scope, context, scenario);
    await expect(fixture.newFacade().revalidate(scope, handle)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
});
it('rejects a foreign tenant proof', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const proof = await fixture.run(a, async (scope) => {
    await expect(fixture.issue(scope, a, { tenantId: b.tenantId })).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    return fixture.issue(scope, a);
  });
  await fixture.run(b, async (scope, context) => {
    await expect(
      fixture.facade.resolve(scope, context, proof, fixture.facts(b)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects owner facts bound to a different actor', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope) => {
    await expect(
      fixture.issue(scope, scenario, { actorUserId: scenario.targetId }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects a copied transaction scope', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const handle = await fixture.resolve(scope, context, scenario);
    await expect(fixture.facade.revalidate({ ...scope }, handle)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
});
it('rejects a handle after its transaction scope closes', async () => {
  const scenario = await fixture.seed();
  const saved = await fixture.run(scenario, async (scope, context) => ({
    scope,
    handle: await fixture.resolve(scope, context, scenario),
  }));
  await expect(fixture.facade.revalidate(saved.scope, saved.handle)).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
});
it('rejects a plan missing tenant authority before the resource callback', async () => {
  await fixture.assertMissingTenantAuthority();
});
it('requires the actual account fence at proof issuance', async () => {
  const scenario = await fixture.seed();
  await fixture.run(
    scenario,
    async (scope) => {
      await expect(fixture.issue(scope, scenario)).rejects.toMatchObject({
        code: 'DEPENDENCY_UNAVAILABLE',
      });
    },
    'authority',
  );
});
it('rejects a resource kind different from the owning proof', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const proof = await fixture.issue(scope, scenario);
    await expect(
      fixture.facade.resolve(scope, context, proof, {
        ...fixture.facts(scenario),
        kind: 'storage',
      }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects a local ID different from the owning proof', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const proof = await fixture.issue(scope, scenario);
    await expect(
      fixture.facade.resolve(scope, context, proof, {
        ...fixture.facts(scenario),
        localId: 'foreign',
      }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects an operation different from the owning proof', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const proof = await fixture.issue(scope, scenario);
    await expect(
      fixture.facade.resolve(scope, context, proof, { ...fixture.facts(scenario), use: 'delete' }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rechecks the owning binding after awaited owner work', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const proof = await fixture.issue(scope, scenario);
    fixture.afterCurrent = () => {
      fixture.change(scenario, { resourceRevision: 2 });
    };
    await expect(
      fixture.facade.resolve(scope, context, proof, fixture.facts(scenario)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('rejects stale account generation and configuration', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, context) => {
    const handle = await fixture.resolve(scope, context, scenario);
    fixture.change(scenario, { accountGeneration: 2, configRevision: 2 });
    await expect(fixture.facade.revalidate(scope, handle)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
});
it('denies a suspended workspace before resource resolution', async () => {
  const scenario = await fixture.seed();
  await fixture.access.database.admin.query(
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1",
    [scenario.tenantId],
  );
  let callbackEntered = false;
  const result = fixture.run(scenario, (scope, context) => {
    callbackEntered = true;
    return fixture.resolve(scope, context, scenario);
  });
  await expect(result).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
    message: 'Workspace is unavailable',
  });
  expect(callbackEntered).toBe(false);
  fixture.observations.push({
    stage: 'workspace_denial_before_resource_callback',
    callbackEntered,
    code: 'RESOURCE_UNAVAILABLE',
  });
});
it('denies an incomplete provisioning workspace', async () => {
  const scenario = await fixture.seed();
  await fixture.access.database.admin.query(
    "UPDATE workspaces.workspaces SET state='provisioning',lifecycle_revision=2 WHERE id=$1",
    [scenario.tenantId],
  );
  let callbackEntered = false;
  const result = fixture.run(scenario, (scope, context) => {
    callbackEntered = true;
    return fixture.resolve(scope, context, scenario);
  });
  await expect(result).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
    message: 'Workspace is unavailable',
  });
  expect(callbackEntered).toBe(false);
  fixture.observations.push({
    stage: 'workspace_denial_before_resource_callback',
    callbackEntered,
    code: 'RESOURCE_UNAVAILABLE',
  });
});
it('retains a workspace namespace and keeps a fresh tenant independent', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const first = await fixture.run(a, async (scope, context) =>
    fixture.facade.revalidate(scope, await fixture.resolve(scope, context, a)),
  );
  const retry = await fixture.run(a, async (scope, context) =>
    fixture.facade.revalidate(scope, await fixture.resolve(scope, context, a)),
  );
  const fresh = await fixture.run(b, async (scope, context) =>
    fixture.facade.revalidate(scope, await fixture.resolve(scope, context, b)),
  );
  expect(retry.key).toBe(first.key);
  expect(fresh.key).not.toBe(first.key);
  expect(first.accountId).toBe(fresh.accountId);
});

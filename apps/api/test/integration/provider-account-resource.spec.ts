import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openProviderAccountResourceFixture,
  type ProviderAccountResourceFixture,
} from '../fixtures/provider-account-resource.js';

import {
  resourcePins,
  recordResourceClosure,
} from '../fixtures/provider-account-resource-closure.js';
import {
  openResourceProcess,
  type ResourceProcessFixture,
  type ResourceChildObservation,
  type ResourceProcessObservation,
} from '../fixtures/provider-account-resource-process.js';
import type { AccessScenario } from '../fixtures/access.js';
let before: Readonly<Record<string, string>> = {};
let processScenario: AccessScenario;
let firstId: string;
let secondId: string;
let processes: ResourceProcessObservation;
let firstChild: ResourceChildObservation;
let firstProcess: ResourceProcessFixture;
let secondProcess: ResourceProcessFixture;
let firstSnapshot: ResourceProcessObservation['first'];
let secondSnapshot: ResourceProcessObservation['second'];
const managed: ResourceProcessFixture[] = [];
let fixture: ProviderAccountResourceFixture;
beforeAll(async () => {
  before = await resourcePins();
  fixture = await openProviderAccountResourceFixture();
});
beforeAll(async () => {
  processScenario = await fixture.seed();
  firstId = (await fixture.accounts.create(processScenario)).id;
  secondId = (await fixture.accounts.create(processScenario)).id;
});
beforeAll(async () => {
  firstProcess = await openResourceProcess(fixture.accounts);
  managed.push(firstProcess);
  await firstProcess.start();
});
beforeAll(async () => { firstSnapshot = await firstProcess.read(processScenario, firstId); });
beforeAll(async () => { firstChild = await firstProcess.close(); });
beforeAll(async () => {
  secondProcess = await openResourceProcess(fixture.accounts);
  managed.push(secondProcess);
  await secondProcess.start();
});
beforeAll(async () => { secondSnapshot = await secondProcess.read(processScenario, secondId); });
beforeAll(async () => {
  const secondChild = await secondProcess.close();
  processes = {
    first: firstSnapshot,
    second: secondSnapshot,
    exits: [...firstChild.exits, ...secondChild.exits],
    artifactPaths: [firstChild.artifactPath, secondChild.artifactPath],
  };
});
afterAll(async () => {
  let cleanup: Readonly<{ accounts: number; intents: number }> | null = null;
  const childCleanup = await Promise.allSettled(managed.map((child) => child.close()));
  try {
    if (typeof fixture !== 'undefined') cleanup = await fixture.close();
  } finally {
    await recordResourceClosure(before, {
      cleanup, childCleanup: childCleanup.map((result) => ({ status: result.status })),
      tenantIds: typeof fixture === 'undefined' ? [] : fixture.knownTenants(),
      cleanupRows: typeof fixture === 'undefined' ? [] : fixture.cleanupRows,
      processes: typeof processes === 'undefined' ? null : processes,
    });
  }
  expect(childCleanup.every((result) => result.status === 'fulfilled')).toBe(true);
  expect(cleanup).toEqual({ accounts: 0, intents: 0 });
});
it('P01 resolves real persisted zero counters and independent revision through the owner producer', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  expect(await fixture.read(s, a.id)).toEqual({
    accountId: a.id,
    provider: 'telegram',
    configVersion: 0,
    accountGeneration: 0,
    resourceRevision: 1,
    observation: 'unobserved',
    readiness: 'unknown',
  });
});
it('P02 makes unknown and foreign accounts equally unavailable', async () => {
  const s = await fixture.seed();
  const other = await fixture.seed();
  const a = await fixture.accounts.create(other);
  await expect(fixture.read(s, a.id)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  await expect(fixture.read(s, randomUUID())).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
});
it('P04 rejects copied serialized and absent admission instead of accepting context claims', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await fixture.accounts.run(s, a.id, async (scope, proof) => {
    await expect(fixture.capabilities.open(scope, { ...proof }, a.id)).rejects.toThrow();
    await expect(
      fixture.capabilities.open(scope, { kind: 'dialog_iframe', tenantId: s.tenantId }, a.id),
    ).rejects.toThrow();
    await expect(fixture.capabilities.open(scope, undefined, a.id)).rejects.toThrow();
  });
});
it('P05 rejects missing account fences copied scopes and closed scopes', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await expect(
    fixture.accounts.run(s, a.id, (scope, proof) => fixture.capabilities.open(scope, proof, a.id), {
      withAccount: false,
    }),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  const closed = await fixture.accounts.run(s, a.id, async (scope, proof) => {
    await expect(fixture.capabilities.open({ ...scope }, proof, a.id)).rejects.toThrow();
    return { scope, handle: await fixture.capabilities.open(scope, proof, a.id) };
  });
  await expect(fixture.capabilities.revalidate(closed.scope, closed.handle)).rejects.toThrow();
});
it('P06 accepts fresh authority with stable owner facts but never transfers an old handle', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  const old = await fixture.open(s, a.id);
  await fixture.accounts.run(s, a.id, async (scope, proof) => {
    await expect(fixture.capabilities.revalidate(scope, old)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    await expect(fixture.capabilities.refresh(scope, { ...proof }, old)).rejects.toThrow();
    const fresh = await fixture.capabilities.refresh(scope, proof, old);
    expect(fresh).not.toBe(old);
    expect(await fixture.capabilities.revalidate(scope, fresh)).toMatchObject({
      resourceRevision: 1,
    });
  });
});
it('P07 rejects copied and foreign handles and same-scope refresh', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await fixture.accounts.run(s, a.id, async (scope, proof) => {
    const h = await fixture.capabilities.open(scope, proof, a.id);
    await expect(fixture.capabilities.revalidate(scope, { ...h })).rejects.toThrow();
    await expect(fixture.capabilities.refresh(scope, proof, h)).rejects.toThrow();
  });
  const old = await fixture.open(s, a.id);
  const other = await fixture.seed();
  await expect(fixture.refresh(other, a.id, old)).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
});
it('P08 refuses publication after a genuine rename despite unchanged resource revision', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  const old = await fixture.open(s, a.id);
  const changed = await fixture.accounts.change(s, a.id, {
    kind: 'rename',
    name: 'Changed owner configuration',
    expectedVersion: 0,
  });
  expect(changed.account.resourceRevision).toBe(1);
  await expect(fixture.refresh(s, a.id, old)).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
  expect(await fixture.read(s, a.id)).toMatchObject({ configVersion: 1, resourceRevision: 1 });
});
it('P09 refuses publication after genuine disable and reenable advances owner revisions', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  const old = await fixture.open(s, a.id);
  await fixture.accounts.change(s, a.id, {
    kind: 'set_enabled',
    enabled: false,
    expectedVersion: 0,
  });
  await expect(fixture.refresh(s, a.id, old)).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
  await fixture.accounts.change(s, a.id, {
    kind: 'set_enabled',
    enabled: true,
    expectedVersion: 1,
  });
  await expect(fixture.refresh(s, a.id, old)).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
  expect(await fixture.read(s, a.id)).toMatchObject({ resourceRevision: 3, accountGeneration: 2 });
});
it('P10 refuses publication after actual Identity session revocation', async () => {
  const s = await fixture.seed();
  const controller = await fixture.accounts.controller(s);
  const a = await fixture.accounts.create(s);
  const old = await fixture.open(s, a.id);
  await fixture.accounts.revoke(controller);
  await expect(fixture.refresh(s, a.id, old)).rejects.toThrow();
});
it('P11 refuses archived resources through the genuine owner', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await fixture.accounts.change(s, a.id, { kind: 'archive', expectedVersion: 0 });
  await expect(fixture.read(s, a.id)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});
it('P12 fixes resource kind and action and rejects a second producer registration', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await fixture.accounts.run(s, a.id, async (scope, proof) => {
    const lease = await fixture.producer.open(scope, proof, a.id);
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, lease.proof, {
        kind: 'storage',
        localId: 'provider-capabilities',
        use: 'read',
      }),
    ).rejects.toThrow();
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, lease.proof, {
        kind: 'connector-state',
        localId: 'provider-capabilities',
        use: 'write',
      }),
    ).rejects.toThrow();
    await expect(fixture.producer.requireCurrent(scope, randomUUID(), 'read')).rejects.toThrow();
  });
  expect(() => {
    fixture.infrastructure.registerProducer(fixture.producer);
  }).toThrow();
});
it('P13 preserves private binding while publishing only a safe logical observation', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await fixture.accounts.bindSyntheticNative(s, a.id);
  const resource = await fixture.read(s, a.id);
  expect(resource).toEqual({
    accountId: a.id,
    provider: 'telegram',
    configVersion: 0,
    accountGeneration: 0,
    resourceRevision: 1,
    observation: 'connected',
    readiness: 'unknown',
  });
  expect(JSON.stringify(resource)).not.toContain('credential');
  expect(JSON.stringify(resource)).not.toContain('-009007199254740993');
});
it('P14 supersedes a same-scope older proof without treating either as dispatch authority', async () => {
  const s = await fixture.seed();
  const a = await fixture.accounts.create(s);
  await fixture.accounts.run(s, a.id, async (scope, proof) => {
    const old = await fixture.capabilities.open(scope, proof, a.id);
    const current = await fixture.capabilities.open(scope, proof, a.id);
    await expect(fixture.capabilities.revalidate(scope, old)).rejects.toThrow();
    expect(await fixture.capabilities.revalidate(scope, current)).toMatchObject({
      readiness: 'unknown',
    });
  });
});
it('P15 proves genuine compiled module DI and fresh-scope fences in two original children', () => {
  expect(processes.first.initial).toEqual(processes.first.fresh);
  expect(processes.second.initial).toEqual(processes.second.fresh);
  expect(processes.first.initial).toMatchObject({
    accountId: firstId,
    configVersion: 0,
    accountGeneration: 0,
    resourceRevision: 1,
    observation: 'unobserved',
    readiness: 'unknown',
  });
  expect(processes.second.initial.accountId).toBe(secondId);
  expect(processes.first).toMatchObject({
    copiedRejected: true,
    renameRejected: true,
    disableRejected: true,
  });
  expect(processes.second).toMatchObject({
    copiedRejected: true,
    renameRejected: true,
    disableRejected: true,
  });
  expect(processes.first.pid).not.toBe(processes.second.pid);
  expect(processes.exits).toHaveLength(2);
  expect(processes.exits).toMatchObject([
    { code: 0, signal: null, forced: false },
    { code: 0, signal: null, forced: false },
  ]);
});

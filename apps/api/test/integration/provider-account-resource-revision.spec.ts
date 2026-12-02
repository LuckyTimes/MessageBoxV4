import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mapProviderAccount } from '../../src/modules/connections/infrastructure/persistence/provider-accounts.mapper.js';
import { openProviderAccountsFixture, type ProviderAccountsFixture } from '../fixtures/provider-accounts.js';
import type { AccessScenario } from '../fixtures/access.js';
import { concurrentRevisionChanges, revisionOracle, seedRevisionMaximum, stagedRevisionRollback } from '../fixtures/provider-account-resource-revision.js';
import { readAcrossRevisionRestart, type RegistryRestartObservation } from '../fixtures/provider-account-resource-revision-process.js';
import { recordRevisionClosure, revisionPins } from '../fixtures/provider-account-resource-revision-closure.js';

let fixture: ProviderAccountsFixture;
let before: Readonly<Record<string, string>> = {};
let restartScenario: AccessScenario;
let restartId: string;
let restarted: RegistryRestartObservation;
beforeAll(async () => {
  before = await revisionPins();
  fixture = await openProviderAccountsFixture();
});
beforeAll(async () => {
  restartScenario = await fixture.seed();
  const account = await fixture.create(restartScenario);
  restartId = account.id;
  await fixture.change(restartScenario, restartId, {
    kind: 'set_enabled', enabled: false, expectedVersion: 0,
  });
});
beforeAll(async () => {
  restarted = await readAcrossRevisionRestart(fixture, restartScenario, restartId);
});
afterAll(async () => {
  let cleanup: Readonly<{ accounts: number; intents: number }> | null = null;
  try {
    if (typeof fixture !== 'undefined') cleanup = await fixture.close();
  } finally {
    await recordRevisionClosure(before, {
      cleanup, restart: typeof restarted === 'undefined' ? null : restarted,
    });
  }
  expect(cleanup).toEqual({ accounts: 0, intents: 0 });
});
it('RR01 persists independent initial zero zero one through the genuine owner', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  expect(a).toMatchObject({ configVersion: 0, accountGeneration: 0, resourceRevision: 1 });
  expect(await fixture.read(s, a.id)).toEqual(a);
  expect(await revisionOracle(fixture, s, a.id)).toEqual({
    config: '0', generation: '0', revision: '1', enabled: true, archived: false, intents: 0,
  });
});
it('RR02 distinguishes rename from effective disable and enable revision transitions', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  const rename = await fixture.change(s, a.id, { kind: 'rename', name: 'Revision rename', expectedVersion: 0 });
  expect(rename.account).toMatchObject({ configVersion: 1, accountGeneration: 0, resourceRevision: 1 });
  const disabled = await fixture.change(s, a.id, { kind: 'set_enabled', enabled: false, expectedVersion: 1 });
  expect(disabled.account).toMatchObject({ configVersion: 2, accountGeneration: 1, resourceRevision: 2 });
  const enabled = await fixture.change(s, a.id, { kind: 'set_enabled', enabled: true, expectedVersion: 2 });
  expect(enabled.account).toMatchObject({ configVersion: 3, accountGeneration: 2, resourceRevision: 3 });
  expect(await revisionOracle(fixture, s, a.id)).toEqual({
    config: '3', generation: '2', revision: '3', enabled: true, archived: false, intents: 1,
  });
});
it('RR03 preserves revision on no-op and repeated archive with one durable stop', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  expect(await fixture.change(s, a.id, { kind: 'set_enabled', enabled: true, expectedVersion: 0 }))
    .toMatchObject({ changed: false, account: a });
  const archived = await fixture.change(s, a.id, { kind: 'archive', expectedVersion: 0 });
  expect(archived.account.resourceRevision).toBe(2);
  expect(await fixture.change(s, a.id, { kind: 'archive', expectedVersion: 0 }))
    .toMatchObject({ changed: false, account: archived.account });
  expect(await revisionOracle(fixture, s, a.id)).toEqual({
    config: '1', generation: '1', revision: '2', enabled: false, archived: true, intents: 1,
  });
});
it('RR04 rolls back staged revision and stop intent on a native SQL fault', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  const initial = await revisionOracle(fixture, s, a.id);
  expect(await stagedRevisionRollback(fixture, s, a.id)).toEqual({
    stagedRevision: 2, stagedIntents: 1, sqlState: '22012',
  });
  expect(await revisionOracle(fixture, s, a.id)).toEqual(initial);
  await fixture.change(s, a.id, { kind: 'set_enabled', enabled: false, expectedVersion: 0 });
  expect(await revisionOracle(fixture, s, a.id)).toEqual({
    config: '1', generation: '1', revision: '2', enabled: false, archived: false, intents: 1,
  });
});
it('RR05 serializes two genuine stale lifecycle saves into one revision advance', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  const result = await concurrentRevisionChanges(fixture, s, a.id);
  expect(result.secondPending).toBe(true);
  expect(result.outcomes).toMatchObject([
    { status: 'fulfilled', value: { account: { resourceRevision: 2 } } },
    { status: 'rejected', reason: { code: 'CONFIG_CONFLICT' } },
  ]);
  expect(await revisionOracle(fixture, s, a.id)).toEqual({
    config: '1', generation: '1', revision: '2', enabled: false, archived: false, intents: 1,
  });
});
it('RR06 refuses revision overflow before any lifecycle or stop write', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  await seedRevisionMaximum(fixture, s, a.id);
  const initial = await revisionOracle(fixture, s, a.id);
  await expect(fixture.change(s, a.id, { kind: 'set_enabled', enabled: false, expectedVersion: 0 }))
    .rejects.toMatchObject({ code: 'CONFIG_CONFLICT' });
  expect(await revisionOracle(fixture, s, a.id)).toEqual(initial);
  const renamed = await fixture.change(s, a.id, { kind: 'rename', name: 'Maximum rename', expectedVersion: 0 });
  expect(renamed.account).toMatchObject({
    configVersion: 1, accountGeneration: 0, resourceRevision: Number.MAX_SAFE_INTEGER,
  });
});
it('RR07 rejects absent zero fractional and unsafe required persistence revisions', async () => {
  const s = await fixture.seed();
  const a = await fixture.create(s);
  expect(() => mapProviderAccount({ ...a, resourceRevision: undefined })).toThrow();
  expect(() => mapProviderAccount({ ...a, resourceRevision: 0 })).toThrow();
  expect(() => mapProviderAccount({ ...a, resourceRevision: 1.5 })).toThrow();
  expect(() => mapProviderAccount({ ...a, resourceRevision: Number.MAX_SAFE_INTEGER + 1 })).toThrow();
  expect(mapProviderAccount(a)).toEqual(a);
});
it('RR08 denies foreign unknown missing copied and closed revision scopes', async () => {
  const s = await fixture.seed();
  const other = await fixture.seed();
  const a = await fixture.create(s);
  expect(await fixture.read(other, a.id)).toBeNull();
  expect(await fixture.read(s, randomUUID())).toBeNull();
  const closed = await fixture.run(s, a.id, (scope) => Promise.resolve(scope));
  await expect(fixture.facade.findCurrent(closed, a.id)).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  await fixture.run(s, a.id, async (scope) => {
    await expect(fixture.facade.findCurrent({ ...scope }, a.id)).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });
  await expect(fixture.run(s, a.id, (scope) => fixture.facade.findCurrent(scope, a.id), { withAccount: false }))
    .rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  expect((await fixture.read(s, a.id))?.resourceRevision).toBe(1);
});
it('RR09 reads the committed noninitial revision across two real compiled processes', () => {
  expect(restarted.first.account).toEqual(restarted.second.account);
  expect(restarted.first.account).toMatchObject({
    id: restartId, configVersion: 1, accountGeneration: 1, resourceRevision: 2, enabled: false,
  });
  expect(restarted.first.pid).not.toBe(restarted.second.pid);
  expect(restarted.exits).toHaveLength(2);
  expect(restarted.exits).toMatchObject([
    { code: 0, signal: null, forced: false },
    { code: 0, signal: null, forced: false },
  ]);
});

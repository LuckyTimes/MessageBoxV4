import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MessageBoxProviderAccountResponse } from '@app/contracts';
import {
  administrationPins,
  recordAdministrationClosure,
} from '../fixtures/provider-account-administration-closure.js';
import {
  openProviderAccountAdministrationFixture,
  type ProviderAccountAdministrationFixture,
  type HttpAccount,
} from '../fixtures/provider-account-administration.js';
import { AccountLifecycleData } from '../fixtures/provider-account-administration-lifecycle.js';
import { accountHttp } from '../fixtures/provider-account-administration-http.js';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { AccountLifecycleFacade } from '../../src/modules/messaging/index.js';
let pins: Readonly<Record<string, string>> = {};
let fixture: ProviderAccountAdministrationFixture | undefined;
let data: AccountLifecycleData;
const accounts: HttpAccount[] = [];
function current(): ProviderAccountAdministrationFixture {
  if (!fixture) throw new Error('Fixture unavailable');
  return fixture;
}
function account(index: number): HttpAccount {
  const result = accounts[index];
  if (!result) throw new Error('Scenario unavailable');
  return result;
}
async function detail(target: HttpAccount) {
  const response = await accountHttp(current().origin, target, { path: '/' + target.account.id });
  expect(response.status).toBe(200);
  return MessageBoxProviderAccountResponse.parse(await response.json());
}
beforeAll(async () => {
  pins = await administrationPins();
  fixture = await openProviderAccountAdministrationFixture('lifecycle');
  data = new AccountLifecycleData(fixture);
  await fixture.startNative();
  await fixture.startApplication();
  await fixture.listenApplication();
  for (let index = 0; index < 6; index += 1) accounts.push(await fixture.seed());
});
afterAll(async () => {
  try {
    if (fixture) await data.cleanup();
  } finally {
    try {
      await fixture?.closeData();
    } finally {
      await recordAdministrationClosure(pins, { suite: 'lifecycle', continuation: true });
    }
  }
});
it('L15 revocation waits for active egress; subsequent revoked retry cannot POST', async () => {
  const target = account(0);
  const csrf = deriveLocalSessionCsrf(target.scenario.cookie);
  const controller = await current().resources.controller(target.scenario);
  expect((await data.disable(target)).status).toBe(201);
  current().native.stopOutcomes.set(target.account.id, 'hold');
  const postBefore = current().native.stopBodies.length;
  const hold = current().native.holdStop(target.account.id);
  const stopping = data.retry(target);
  await hold.started;
  expect(current().native.stopBodies).toHaveLength(postBefore + 1);
  expect(current().native.stopBodies.at(-1)).toEqual({ action: 'stop', fields: {} });
  let revoked = false;
  const revocation = current()
    .resources.accounts.revoke(controller)
    .then(() => {
      revoked = true;
    });
  try {
    await current().resources.accounts.waitForExclusiveAttempt();
    expect(revoked).toBe(false);
  } finally {
    current().native.releaseStop(target.account.id);
  }
  expect(await (await stopping).json()).toEqual({ state: 'completed' });
  await revocation;
  const before = current().native.stopBodies.length;
  const missing = await data.retry(target);
  expect(missing.status).toBe(403);
  expect(await missing.json()).toMatchObject({ error: { code: 'ACCESS_DENIED' } });
  const denied = await accountHttp(current().origin, target, {
    path: '/' + target.account.id + '/stop-retry',
    method: 'POST',
    csrf: false,
    headers: { 'x-csrf-token': csrf },
  });
  expect(denied.status).toBe(401);
  expect(await denied.json()).toMatchObject({ error: { code: 'SESSION_UNAVAILABLE' } });
  expect(current().native.stopBodies).toHaveLength(before);
});

it('R01 actual concurrent public rename CAS has one winner and one conflict without mixed state', async () => {
  const target = account(1);
  const responses = await Promise.all(
    ['First', 'Second'].map((name) =>
      accountHttp(current().origin, target, {
        path: '/' + target.account.id,
        method: 'PATCH',
        body: { name, expectedVersion: 0 },
      }),
    ),
  );
  expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
  const winner = responses.find((response) => response.status === 200);
  if (!winner) throw new Error('Missing CAS winner');
  const result = MessageBoxProviderAccountResponse.parse(await winner.json());
  expect(await detail(target)).toMatchObject({
    id: target.account.id,
    name: result.name,
    configVersion: 1,
  });
  expect(await current().resources.accounts.read(target.owner, target.account.id)).toMatchObject({
    name: result.name,
    configVersion: 1,
  });
});
it('R02 real queued cancellation then injected failure rolls back account and stop intent in same transaction', async () => {
  const target = account(2);
  await data.messages(target);
  const before = await current().resources.accounts.read(target.owner, target.account.id);
  const rows = await data.rows(target);
  const app = current().app;
  if (!app) throw new Error('Application unavailable');
  const messaging = app.get(AccountLifecycleFacade);
  const original = messaging.cancelQueued.bind(messaging);
  const fault = vi.spyOn(messaging, 'cancelQueued').mockImplementation(async (...args) => {
    await original(...args);
    throw new Error('Synthetic failure after real queued cancellation');
  });
  try {
    expect((await data.disable(target)).status).toBe(500);
  } finally {
    fault.mockRestore();
  }
  expect(await current().resources.accounts.read(target.owner, target.account.id)).toEqual(before);
  expect(await data.rows(target)).toEqual(rows);
  expect(await data.stopState(target)).toEqual([]);
});
it('R03 public stop DTO distinguishes current pending, unknown and superseded generation after real timeout and late ACK', async () => {
  const target = account(3);
  expect((await detail(target)).stop).toEqual({
    state: 'none',
    accountGeneration: null,
    current: false,
  });
  expect((await data.disable(target)).status).toBe(201);
  expect(await detail(target)).toMatchObject({
    connected: null,
    readiness: 'disabled',
    stop: { state: 'pending', accountGeneration: 1, current: true },
  });
  current().native.stopOutcomes.set(target.account.id, 'hold');
  const before = current().native.stopBodies.length;
  const hold = current().native.holdStop(target.account.id);
  const stopping = data.retry(target);
  await hold.started;
  expect(current().native.stopBodies).toHaveLength(before + 1);
  expect(current().native.stopBodies.at(-1)).toEqual({ action: 'stop', fields: {} });
  expect(await (await stopping).json()).toEqual({ state: 'unknown' });
  expect((await detail(target)).stop).toEqual({
    state: 'unknown',
    accountGeneration: 1,
    current: true,
  });
  const enabled = await accountHttp(current().origin, target, {
    path: '/' + target.account.id + '/lifecycle',
    method: 'POST',
    body: { kind: 'set_enabled', enabled: true, expectedVersion: 1 },
  });
  expect(enabled.status).toBe(201);
  current().native.releaseStop(target.account.id);
  expect(await detail(target)).toMatchObject({
    enabled: true,
    connected: null,
    accountGeneration: 2,
    stop: { state: 'unknown', accountGeneration: 1, current: false },
  });
  expect(await data.stopState(target)).toEqual(['unknown']);
  expect(await (await data.retry(target)).json()).toEqual({ state: 'no_pending' });
  expect(current().native.stopBodies).toHaveLength(before + 1);
});
it('R04 public stop DTO records explicit unsupported without remote completion or POST', async () => {
  const target = account(4);
  expect((await data.disable(target)).status).toBe(201);
  current().native.support.set(target.account.id, false);
  const before = current().native.stopBodies.length;
  expect(await (await data.retry(target)).json()).toEqual({ state: 'unsupported' });
  expect(await detail(target)).toMatchObject({
    connected: null,
    stop: { state: 'unsupported', accountGeneration: 1, current: true },
  });
  expect(current().native.stopBodies).toHaveLength(before);
});
it('R05 expired genuine session with valid CSRF cannot observe or dispatch stop', async () => {
  const target = account(5);
  expect((await data.disable(target)).status).toBe(201);
  const before = current().native.methods.length;
  const changed = await current().resources.accounts.access.database.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=now()-interval '1 second' WHERE tenant_id=$1 AND id=$2",
    [target.scenario.tenantId, target.scenario.sessionId],
  );
  expect(changed.rowCount).toBe(1);
  const response = await accountHttp(current().origin, target, {
    path: '/' + target.account.id + '/stop-retry',
    method: 'POST',
    csrf: false,
    headers: { 'x-csrf-token': deriveLocalSessionCsrf(target.scenario.cookie) },
  });
  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({ error: { code: 'SESSION_UNAVAILABLE' } });
  expect(current().native.methods).toHaveLength(before);
  expect(await data.stopState(target)).toEqual(['pending']);
});

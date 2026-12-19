import {
  readAcrossAdministrationRestart,
  type RegistryRestartObservation,
} from '../fixtures/provider-account-administration-process.js';
import {
  administrationPins,
  recordAdministrationClosure,
} from '../fixtures/provider-account-administration-closure.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import {
  openProviderAccountAdministrationFixture,
  type ProviderAccountAdministrationFixture,
  type HttpAccount,
} from '../fixtures/provider-account-administration.js';
import {
  AccountLifecycleData,
  installStopTrace,
} from '../fixtures/provider-account-administration-lifecycle.js';

let pins: Readonly<Record<string, string>> = {};
let fixture: ProviderAccountAdministrationFixture | undefined;
let data: AccountLifecycleData;
let restart: RegistryRestartObservation | undefined;
let restartSetup: unknown;
let trace: (() => Promise<void>) | undefined;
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
beforeAll(async () => {
  pins = await administrationPins();
  fixture = await openProviderAccountAdministrationFixture('lifecycle');
  data = new AccountLifecycleData(fixture);
  await fixture.startNative();
  await fixture.startApplication();
  await fixture.listenApplication();
  trace = installStopTrace(fixture);
  for (let index = 0; index < 9; index += 1) accounts.push(await fixture.seed());
});
beforeAll(async () => {
  await data.disable(account(0));
  const target = account(6);
  const disabled = await data.disable(target);
  current().native.stopOutcomes.set(target.account.id, 'outage');
  const response = await data.retry(target);
  restartSetup = {
    disabled: disabled.status,
    status: response.status,
    result: await response.json(),
  };
  restart = await readAcrossAdministrationRestart(
    current().resources.accounts,
    target.owner,
    target.account.id,
  );
});
afterAll(async () => {
  try {
    await trace?.();
    if (fixture) await data.cleanup();
  } finally {
    try {
      await fixture?.closeData();
    } finally {
      await recordAdministrationClosure(pins, { suite: 'lifecycle' });
    }
  }
});

it('L02 fresh explicit true and genuine one-use permit admit fixed stop POST', async () => {
  const target = account(0);
  const response = await data.retry(target);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ state: 'completed' });
  expect(current().native.stopBodies.at(-1)).toEqual({ action: 'stop', fields: {} });
  expect(await data.stopState(target)).toEqual(['completed']);
  expect(
    (await current().resources.accounts.read(target.owner, target.account.id))?.nativeConnected,
  ).toBeNull();
});
it('L03 completed retry does not issue another native stop', async () => {
  const before = current().native.stopBodies.length;
  const response = await data.retry(account(0));
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ state: 'no_pending' });
  expect(current().native.stopBodies).toHaveLength(before);
});
it('L04 explicit false records unsupported without POST', async () => {
  const target = account(1);
  expect((await data.disable(target)).status).toBe(201);
  current().native.support.set(target.account.id, false);
  const before = current().native.stopBodies.length;
  expect(await (await data.retry(target)).json()).toEqual({ state: 'unsupported' });
  expect(current().native.stopBodies).toHaveLength(before);
  expect(await data.stopState(target)).toEqual(['unsupported']);
});
it('L05 explicit unknown records durable unknown without POST', async () => {
  const target = account(2);
  expect((await data.disable(target)).status).toBe(201);
  current().native.support.set(target.account.id, null);
  const before = current().native.stopBodies.length;
  expect(await (await data.retry(target)).json()).toEqual({ state: 'unknown' });
  expect(current().native.stopBodies).toHaveLength(before);
  expect(await data.stopState(target)).toEqual(['unknown']);
});
it('L06 remote unavailable leaves retryable unknown and account disabled', async () => {
  const target = account(3);
  expect((await data.disable(target)).status).toBe(201);
  current().native.stopOutcomes.set(target.account.id, 'outage');
  expect(await (await data.retry(target)).json()).toEqual({ state: 'unknown' });
  expect(await data.stopState(target)).toEqual(['unknown']);
  expect((await current().resources.accounts.read(target.owner, target.account.id))?.enabled).toBe(
    false,
  );
});
it('L07 later genuine administrator retry completes the same durable intent', async () => {
  const target = account(3);
  current().native.stopOutcomes.set(target.account.id, 'complete');
  expect(await (await data.retry(target)).json()).toEqual({ state: 'completed' });
  expect(await data.stopState(target)).toEqual(['completed']);
});

it('L10 two real compiled child processes recover the durable unknown stop before genuine retry', async () => {
  expect(restartSetup).toEqual({ disabled: 201, status: 201, result: { state: 'unknown' } });
  if (!restart) throw new Error('Missing actual child restart evidence');
  expect(restart.first.pid).not.toBe(restart.second.pid);
  expect(restart.first.pending).toHaveLength(1);
  expect(restart.second.pending).toEqual(restart.first.pending);
  expect(restart.second.pending[0]?.state).toBe('unknown');
  const target = account(6);
  current().native.stopOutcomes.set(target.account.id, 'complete');
  expect(await (await data.retry(target)).json()).toEqual({ state: 'completed' });
});

it('L14 real active stop egress serializes a competing enable and prevents old ACK from reviving connection', async () => {
  const target = account(7);
  expect((await data.disable(target)).status).toBe(201);
  current().native.stopOutcomes.set(target.account.id, 'hold');
  const postBefore = current().native.stopBodies.length;
  const hold = current().native.holdStop(target.account.id);
  const stopping = data.retry(target);
  await hold.started;
  expect(current().native.stopBodies).toHaveLength(postBefore + 1);
  expect(current().native.stopBodies.at(-1)).toEqual({ action: 'stop', fields: {} });
  let completed = false;
  const enabling = current()
    .resources.accounts.change(target.owner, target.account.id, {
      kind: 'set_enabled',
      enabled: true,
      expectedVersion: 1,
    })
    .then((result) => {
      completed = true;
      return result;
    });
  try {
    await current().resources.accounts.waitForExclusiveAttempt();
    expect(completed).toBe(false);
  } finally {
    current().native.releaseStop(target.account.id);
  }
  expect(await (await stopping).json()).toEqual({ state: 'completed' });
  const changed = await enabling;
  expect(changed.account).toMatchObject({
    enabled: true,
    accountGeneration: 2,
    resourceRevision: 3,
    nativeConnected: null,
  });
  expect(await data.stopState(target)).toEqual(['completed']);
});

it('L15 revocation waits for active egress; subsequent revoked retry cannot POST', async () => {
  const target = account(8);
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
  const denied = await data.retry(target, csrf);
  expect(denied.status).toBe(401);
  expect(await denied.json()).toMatchObject({ error: { code: 'SESSION_UNAVAILABLE' } });
  expect(current().native.stopBodies).toHaveLength(before);
});

import {
  administrationPins,
  recordAdministrationClosure,
} from '../fixtures/provider-account-administration-closure.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxProviderAccountResponse } from '@app/contracts';
import {
  openProviderAccountAdministrationFixture,
  type ProviderAccountAdministrationFixture,
  type HttpAccount,
} from '../fixtures/provider-account-administration.js';
import { accountHttp } from '../fixtures/provider-account-administration-http.js';

let pins: Readonly<Record<string, string>> = {};
let fixture: ProviderAccountAdministrationFixture | undefined;
let admin: HttpAccount;
function current(): ProviderAccountAdministrationFixture {
  if (!fixture) throw new Error('Fixture unavailable');
  return fixture;
}
beforeAll(async () => {
  pins = await administrationPins();
  fixture = await openProviderAccountAdministrationFixture('administration');
  await fixture.startNative();
  await fixture.startApplication();
  await fixture.listenApplication();
  admin = await fixture.seed();
});
afterAll(async () => {
  try {
    await fixture?.closeData();
  } finally {
    await recordAdministrationClosure(pins, { suite: 'administration-recovery' });
  }
});

it('A01 actual public create returns server UUID and safe independent initial state', async () => {
  const response = await accountHttp(current().origin, admin, {
    path: '',
    method: 'POST',
    body: { provider: 'max', name: 'Own account' },
  });
  expect(response.status).toBe(201);
  const dto = MessageBoxProviderAccountResponse.parse(await response.json());
  expect(dto).toMatchObject({
    provider: 'max',
    name: 'Own account',
    enabled: true,
    archived: false,
    configVersion: 0,
    accountGeneration: 0,
    resourceRevision: 1,
    connected: null,
    readiness: 'unbound',
  });
  expect(dto.id).not.toBe(admin.account.id);
});

it('A07 current rename advances config only and stale rename leaves persisted state intact', async () => {
  const response = await accountHttp(current().origin, admin, {
    path: '/' + admin.account.id,
    method: 'PATCH',
    body: { name: 'Renamed', expectedVersion: 0 },
  });
  expect(response.status).toBe(200);
  const dto = MessageBoxProviderAccountResponse.parse(await response.json());
  expect(dto).toMatchObject({
    name: 'Renamed',
    configVersion: 1,
    accountGeneration: 0,
    resourceRevision: 1,
  });
  const stale = await accountHttp(current().origin, admin, {
    path: '/' + admin.account.id,
    method: 'PATCH',
    body: { name: 'Stale', expectedVersion: 0 },
  });
  expect(stale.status).toBe(409);
  const read = await accountHttp(current().origin, admin, { path: '/' + admin.account.id });
  expect(MessageBoxProviderAccountResponse.parse(await read.json())).toEqual(dto);
});
it('A08 real 044 capability route remains served by current provider producer', async () => {
  const response = await current().request(admin);
  expect(response.status).toBe(200);
  const body: unknown = await response.json();
  expect(body).toMatchObject({
    accountId: admin.account.id,
    configVersion: 1,
    observation: 'observed',
  });
});
it('A09 effective disable clears stale native observation and local diagnostics perform no GET', async () => {
  const changed = await accountHttp(current().origin, admin, {
    path: '/' + admin.account.id + '/lifecycle',
    method: 'POST',
    body: { kind: 'set_enabled', enabled: false, expectedVersion: 1 },
  });
  expect(changed.status).toBe(201);
  expect(MessageBoxProviderAccountResponse.parse(await changed.json())).toMatchObject({
    enabled: false,
    connected: null,
    readiness: 'disabled',
    resourceRevision: 2,
    accountGeneration: 1,
  });
  const before = current().methods.length;
  const capability = await current().request(admin);
  expect(capability.status).toBe(200);
  expect(await capability.json()).toMatchObject({ availability: 'disabled' });
  expect(current().methods).toHaveLength(before);
});
it('A10 reenable retains unknown native connection and increments independent lifecycle counters', async () => {
  const response = await accountHttp(current().origin, admin, {
    path: '/' + admin.account.id + '/lifecycle',
    method: 'POST',
    body: { kind: 'set_enabled', enabled: true, expectedVersion: 2 },
  });
  expect(response.status).toBe(201);
  expect(MessageBoxProviderAccountResponse.parse(await response.json())).toMatchObject({
    enabled: true,
    connected: null,
    configVersion: 3,
    accountGeneration: 2,
    resourceRevision: 3,
  });
});

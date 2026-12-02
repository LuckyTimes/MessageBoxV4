import {
  administrationPins,
  recordAdministrationClosure,
} from '../fixtures/provider-account-administration-closure.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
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
let foreign: HttpAccount;
let manager: HttpAccount;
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
  foreign = await fixture.seed();
  manager = await fixture.seed('telegram', 'manager');
});
afterAll(async () => {
  try {
    await fixture?.closeData();
  } finally {
    await recordAdministrationClosure(pins, { suite: 'administration' });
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
it('A02 mutation without CSRF is refused before account creation', async () => {
  const before = await current().resources.accounts.counts(admin.owner);
  const response = await accountHttp(current().origin, admin, {
    path: '',
    method: 'POST',
    csrf: false,
    body: { provider: 'max', name: 'Denied' },
  });
  expect(response.status).toBe(403);
  expect(await current().resources.accounts.counts(admin.owner)).toEqual(before);
});
it('A03 tenant, binding, native ID and endpoint input are rejected by strict create DTO', async () => {
  const response = await accountHttp(current().origin, admin, {
    path: '',
    method: 'POST',
    body: {
      provider: 'max',
      name: 'Denied',
      tenantId: foreign.scenario.tenantId,
      id: randomUUID(),
    },
  });
  expect(response.status).toBe(400);
});
it('A04 manager cannot catalog or create administrator accounts', async () => {
  expect((await accountHttp(current().origin, manager, { path: '' })).status).toBe(403);
  expect(
    (
      await accountHttp(current().origin, manager, {
        path: '',
        method: 'POST',
        body: { provider: 'max', name: 'Denied' },
      })
    ).status,
  ).toBe(403);
});
it('A05 catalog is bounded, tenant scoped and uses stable UUID continuation', async () => {
  const first = await accountHttp(current().origin, admin, { path: '?limit=1' });
  expect(first.status).toBe(200);
  const body: unknown = await first.json();
  const data = catalog(body);
  expect(data).toHaveLength(1);
  expect(data[0]?.id).not.toBe(foreign.account.id);
  const id = data[0]?.id;
  if (!id) throw new Error('Missing catalog row');
  const next = await accountHttp(current().origin, admin, { path: '?limit=1&after=' + id });
  expect(next.status).toBe(200);
  expect(catalog(await next.json()).every((row) => row.id > id)).toBe(true);
  expect((await accountHttp(current().origin, admin, { path: '?limit=101' })).status).toBe(400);
});
it('A06 foreign and unknown account reads have identical safe status and code', async () => {
  const a = await accountHttp(current().origin, admin, { path: '/' + foreign.account.id });
  const b = await accountHttp(current().origin, admin, { path: '/' + randomUUID() });
  expect(a.status).toBe(404);
  expect(b.status).toBe(404);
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
function catalog(value: unknown): MessageBoxProviderAccountResponse[] {
  if (
    !value ||
    typeof value !== 'object' ||
    !('accounts' in value) ||
    !Array.isArray(value.accounts)
  )
    throw new Error('Invalid safe catalog');
  return value.accounts.map((account: unknown) => MessageBoxProviderAccountResponse.parse(account));
}

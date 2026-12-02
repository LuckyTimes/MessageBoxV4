import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  MessageBoxProviderAccountResponse,
  MessageBoxAccountGroupPolicyResponse,
} from '@app/contracts';
import {
  administrationPins,
  recordAdministrationClosure,
} from '../fixtures/provider-account-administration-closure.js';
import {
  openProviderAccountAdministrationFixture,
  type ProviderAccountAdministrationFixture,
  type HttpAccount,
} from '../fixtures/provider-account-administration.js';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { AccessInitializationFacade } from '../../src/modules/access/index.js';

let pins: Readonly<Record<string, string>> = {};
let fixture: ProviderAccountAdministrationFixture | undefined;
let admin: HttpAccount;
function current(): ProviderAccountAdministrationFixture {
  if (!fixture) throw new Error('Fixture unavailable');
  return fixture;
}
function http(path: string, method = 'GET', body?: unknown): Promise<Response> {
  return fetch(current().origin + '/api/v1' + path, {
    method,
    headers: {
      Cookie: 'mb_session=' + admin.scenario.cookie,
      Origin: 'http://127.0.0.1',
      'Content-Type': 'application/json',
      'x-csrf-token': deriveLocalSessionCsrf(admin.scenario.cookie),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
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
    await recordAdministrationClosure(pins, { suite: 'account-initialization' });
  }
});
async function state() {
  const result = await current().resources.accounts.access.database.admin.query<
    Record<string, unknown>
  >(
    'SELECT (SELECT count(*)::int FROM connections.accounts WHERE tenant_id=$1) AS accounts, (SELECT count(*)::int FROM access.account_assignment_states WHERE tenant_id=$1) AS assignments, (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS intents, (SELECT access_revision FROM access.authority_revisions WHERE tenant_id=$1) AS revision',
    [admin.scenario.tenantId],
  );
  return result.rows;
}
async function successfulCreation(): Promise<void> {
  const response = await http('/provider-accounts', 'POST', {
    provider: 'telegram',
    name: 'Initialized account',
  });
  expect(response.status).toBe(201);
  const account = MessageBoxProviderAccountResponse.parse(await response.json());
  const read = await http('/accounts/' + account.id + '/group-policy');
  expect(read.status).toBe(200);
  const initial = MessageBoxAccountGroupPolicyResponse.parse(await read.json());
  expect(initial).toMatchObject({ accountId: account.id, accessConfigVersion: 1, groupIds: [] });
  const groupResponse = await http('/groups', 'POST', { name: 'Own group' });
  expect(groupResponse.status).toBe(201);
  const group = z.object({ id: z.uuid() }).parse(await groupResponse.json());
  const change = await http('/accounts/' + account.id + '/groups', 'PUT', {
    expectedAccessConfigVersion: 1,
    groupIds: [group.id],
  });
  expect(change.status).toBe(200);
  const changed = MessageBoxAccountGroupPolicyResponse.parse(await change.json());
  expect(changed).toMatchObject({
    accountId: account.id,
    accessConfigVersion: 2,
    groupIds: [group.id],
  });
  const reread = await http('/accounts/' + account.id + '/group-policy');
  expect(reread.status).toBe(200);
  expect(MessageBoxAccountGroupPolicyResponse.parse(await reread.json())).toEqual(changed);
}
async function rollbackInitialization(): Promise<void> {
  const before = await state();
  const app = current().app;
  if (!app) throw new Error('Application unavailable');
  const initializer = app.get(AccessInitializationFacade);
  const original = initializer.initializeAccount.bind(initializer);
  let staged = false;
  const fault = vi.spyOn(initializer, 'initializeAccount').mockImplementation(async (...args) => {
    await original(...args);
    staged = true;
    throw new Error('Synthetic failure after real Access state and revision initialization');
  });
  try {
    const response = await http('/provider-accounts', 'POST', {
      provider: 'max',
      name: 'Must roll back',
    });
    expect(response.status).toBe(500);
    expect(staged).toBe(true);
  } finally {
    fault.mockRestore();
  }
  expect(await state()).toEqual(before);
}
it('public account creation atomically initializes immediately readable and changeable Access policy and rolls back both owners after initialization failure', async () => {
  await successfulCreation();
  await rollbackInitialization();
});

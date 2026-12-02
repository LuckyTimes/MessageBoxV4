import { randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MessageBoxApiError, MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import {
  openProviderContractHttpFixture,
  type HttpAccount,
  type ProviderContractHttpFixture,
} from '../fixtures/provider-contract-http.js';

vi.setConfig({ testTimeout: 20_000 });

let fixture: ProviderContractHttpFixture | undefined;
function current(): ProviderContractHttpFixture {
  if (!fixture) throw new Error('HTTP fixture missing');
  return fixture;
}
beforeAll(async () => {
  fixture = await openProviderContractHttpFixture('http');
});
beforeAll(async () => {
  await current().startNative();
});
beforeAll(async () => {
  await current().startApplication();
});
beforeAll(async () => {
  await current().listenApplication();
});
afterAll(async () => {
  await fixture?.closeApplication();
});
afterAll(async () => {
  if (!fixture) return;
  await current().closeData();
  expect(current().resources.cleanupRows).toHaveLength(17);
  expect(current().resources.cleanupRows).toContainEqual({
    table: 'workspaces.workspaces',
    rows: 0,
  });
  expect(current().resources.cleanupRows.every((row) => row.rows === 0)).toBe(true);
  expect(current().methods.every((method) => method === 'GET')).toBe(true);
});
async function dto(response: Response): Promise<MessageBoxProviderCapabilitiesResponse> {
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const body: unknown = await response.json();
  return MessageBoxProviderCapabilitiesResponse.parse(body);
}
async function denied(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  const body: unknown = await response.json();
  expect(MessageBoxApiError.parse(body).error.code).toBe(code);
}
it.each(['telegram', 'whatsapp', 'max'] as const)(
  'P3-H01 real RootApp ownadmin %s capabilities preserve safe directed facts',
  async (provider) => {
    const account = await current().seed(provider);
    const body = await dto(await current().request(account));
    expect(body.accountId).toBe(account.account.id);
    expect(body.provider).toBe(provider);
    expect(body.resourceRevision).toBe(account.account.resourceRevision);
    expect(body.observation).toBe('observed');
    expect(body.observedAt).toBeDefined();
    expect(body.diagnostic?.httpStatus).toBe(200);
    expect(
      body.facts.some(
        (fact) =>
          fact.operation === 'message.text' &&
          fact.direction === 'outgoing' &&
          fact.chatKind === 'direct' &&
          fact.advertisedSupport === true,
      ),
    ).toBe(true);
    expect(body.facts.every((fact) => fact.readiness === 'unknown')).toBe(true);
    for (const field of [
      'technicalCapabilities',
      'lifecycleStop',
      'nativeAccountId',
      'companyId',
      'connectorId',
      'credentialRef',
      'serviceCredential',
      'profile',
      'payload',
    ])
      expect(JSON.stringify(body).includes('"' + field + '"')).toBe(false);
  },
);
it.each([
  '?companyId=foreign',
  '?nativeAccountId=other',
  '?credentialRef=other',
  '?provider=max',
  '?accountId=other',
])('P3-H02 rejects caller routing input %s before native IO', async (suffix) => {
  const account = await current().seed();
  const before = current().methods.length;
  await denied(await current().request(account, { suffix }), 400, 'VALIDATION_FAILED');
  expect(current().methods.length).toBe(before);
});
it.each([
  [{ Authorization: 'Bearer rejected' }, 403, 'ACCESS_DENIED'],
  [{ Cookie: '' }, 401, 'SESSION_UNAVAILABLE'],
  [{ Cookie: 'mb_session=invalid' }, 401, 'SESSION_UNAVAILABLE'],
] as const)('P3-H03 cookie-only authentication %j', async (headers, status, code) => {
  const account = await current().seed();
  const before = current().methods.length;
  await denied(await current().request(account, { headers }), status, code);
  expect(current().methods.length).toBe(before);
});
it('P3-H04 real manager is denied without account existence disclosure', async () => {
  const account = await current().seed('telegram', 'manager');
  const before = current().methods.length;
  await denied(await current().request(account), 403, 'ACCESS_DENIED');
  expect(current().methods.length).toBe(before);
});
it.each(['foreign', 'unknown', 'archived'])(
  'P3-H05 %s account is unavailable before native IO',
  async (kind) => {
    const account = await current().seed();
    let id = account.account.id;
    if (kind === 'foreign') id = (await current().seed()).account.id;
    if (kind === 'unknown') id = randomUUID();
    if (kind === 'archived')
      await current().resources.accounts.change(account.owner, id, {
        kind: 'archive',
        expectedVersion: 0,
      });
    const before = current().methods.length;
    await denied(await current().request(account, { id }), 404, 'RESOURCE_UNAVAILABLE');
    expect(current().methods.length).toBe(before);
  },
);
it('P3-H06 genuine disable preserves ownadmin diagnostics without native GET', async () => {
  const account = await current().seed();
  const changed = await current().resources.accounts.change(account.owner, account.account.id, {
    kind: 'set_enabled',
    expectedVersion: 0,
    enabled: false,
  });
  const before = current().methods.length;
  const body = await dto(await current().request(account));
  expect(body.availability).toBe('disabled');
  expect(body.resourceRevision).toBe(changed.account.resourceRevision);
  expect(body.observation).toBe('not_observed');
  expect(body.observedAt).toBeUndefined();
  expect(current().methods.length).toBe(before);
});
it.each(['unbound', 'unknown', 'disconnected', 'unconfigured'])(
  'P3-H07 synthetic %s facts have directed unknown cells and no GET',
  async (state) => {
    const account = await current().seed();
    await current().setNative(account.owner, account.account.id, {
      connected: state === 'unbound' || state === 'unknown' ? null : state !== 'disconnected',
      bound: state !== 'unbound',
      ...(state === 'unconfigured' ? { credentialRef: 'unconfigured' } : {}),
    });
    const before = current().methods.length;
    const body = await dto(await current().request(account));
    expect(body.availability).toBe(state === 'unconfigured' ? 'provider_unavailable' : state);
    expect(body.observation).toBe('not_observed');
    expect(body.observedAt).toBeUndefined();
    expect(body.facts.length).toBeGreaterThan(0);
    expect(
      body.facts.every(
        (fact) =>
          fact.support === null &&
          fact.advertisedSupport === null &&
          fact.presence === 'unobserved' &&
          fact.provenance === 'unknown',
      ),
    ).toBe(true);
    expect(
      body.facts.some((fact) => fact.obligationIds.length > 0 && fact.preservationSupport !== null),
    ).toBe(true);
    expect(current().methods.length).toBe(before);
  },
);
it.each(['outage', 'malformed', 'before_disconnect', 'after_disconnect'] as const)(
  'P3-H08 actual private %s never publishes junk facts',
  async (mode) => {
    const account = await current().seed();
    current().modes.set(account.account.id, mode);
    const body = await dto(await current().request(account));
    expect(body.observation).toBe('not_observed');
    expect(body.observedAt).toBeUndefined();
    expect(
      body.facts.every((fact) => fact.support === null && fact.advertisedSupport === null),
    ).toBe(true);
    expect(body.availability).toBe(
      mode === 'malformed' || mode === 'after_disconnect'
        ? 'invalid_observation'
        : 'provider_unavailable',
    );
    expect(body.diagnostic?.httpStatus).toBe(
      mode === 'before_disconnect' ? undefined : mode === 'outage' ? 503 : 200,
    );
  },
);
async function changeDuringRead(kind: string, account: HttpAccount): Promise<void> {
  const accounts = current().resources.accounts;
  if (kind === 'rename')
    await accounts.change(account.owner, account.account.id, {
      kind: 'rename',
      expectedVersion: 0,
      name: 'renamed',
    });
  if (kind === 'disable')
    await accounts.change(account.owner, account.account.id, {
      kind: 'set_enabled',
      expectedVersion: 0,
      enabled: false,
    });
  if (kind === 'archive')
    await accounts.change(account.owner, account.account.id, {
      kind: 'archive',
      expectedVersion: 0,
    });
  if (kind === 'session')
    await accounts.revoke({ ...account.owner, targetId: account.owner.actorId });
  if (kind === 'binding_storage_fault')
    await current().setNative(account.owner, account.account.id, {
      connected: true,
      credentialRef: 'changed',
    });
  if (kind === 'observation_storage_fault')
    await current().setNative(account.owner, account.account.id, { connected: false });
}
it.each([
  'rename',
  'disable',
  'archive',
  'binding_storage_fault',
  'observation_storage_fault',
])(
  'P3-H10 %s during real native GET closes SQL first and denies stale publication',
  async (kind) => {
    const account = await current().seed();
    const hold = current().hold(account.account.id);
    const response = current().request(account);
    await hold.started;
    try {
      await changeDuringRead(kind, account);
      expect(hold.closed).toBe(false);
    } finally {
      current().release(account.account.id);
    }
    await denied(
      await response,
      kind === 'session' ? 401 : 404,
      kind === 'session' ? 'SESSION_UNAVAILABLE' : 'RESOURCE_UNAVAILABLE',
    );
  },
);
it('P3-H11 public caller cancellation aborts the actual outstanding private stream', async () => {
  const account = await current().seed();
  const hold = current().hold(account.account.id);
  const controller = new AbortController();
  const response = current().request(account, { signal: controller.signal });
  await hold.started;
  controller.abort();
  await expect(response).rejects.toThrow();
  if (!hold.closed)
    await new Promise<void>((resolve) => {
      hold.response?.once('close', resolve);
    });
  expect(hold.closed).toBe(true);
  current().release(account.account.id);
});
it('P3-H12 invalid public UUID receives production validation mapping', async () => {
  const account = await current().seed();
  await denied(await current().request(account, { id: 'invalid' }), 400, 'VALIDATION_FAILED');
});
it('P3-H13 GET body is rejected by real public HTTP mapping', async () => {
  const account = await current().seed();
  const status = await new Promise<number>((resolve, reject) => {
    const request = httpRequest(
      current().origin + '/api/v1/provider-accounts/' + account.account.id + '/capabilities',
      {
        method: 'GET',
        headers: { Cookie: 'mb_session=' + account.scenario.cookie, 'Content-Length': '1' },
      },
      (response) => {
        response.resume();
        response.once('end', () => {
          resolve(response.statusCode ?? 0);
        });
      },
    );
    request.once('error', reject);
    request.end('x');
  });
  expect(status).toBe(400);
});

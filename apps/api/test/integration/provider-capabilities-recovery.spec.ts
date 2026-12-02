import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MessageBoxApiError, MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { ProviderAccountUnavailableError } from '../../src/modules/connections/domain/provider-accounts.js';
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
async function captured(account: HttpAccount) {
  const previous = await current().rootRun(account, (scope, proof) =>
    current().capabilities.open(scope, proof, account.account.id),
  );
  const before = current().methods.length;
  const observation = await current().capabilities.observe(previous, new AbortController().signal);
  expect(current().methods.length).toBe(before + 1);
  return { previous, observation };
}
async function publish(account: HttpAccount, record: { previous: object; observation: object }) {
  return current().rootRun(account, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, record.previous);
    return current().capabilities.project(scope, fresh, record.observation);
  });
}

let outageA: HttpAccount;
let outageB: HttpAccount;
let pairB: HttpAccount;
let sessionAccount: HttpAccount;
let revoker: Awaited<ReturnType<ProviderContractHttpFixture['resources']['controller']>>;
beforeAll(async () => {
  outageA = await current().seed('telegram');
});
beforeAll(async () => {
  outageB = await current().seed('max');
});
beforeAll(async () => {
  pairB = await current().seed('max');
});
beforeAll(async () => {
  sessionAccount = await current().seed();
});
beforeAll(async () => {
  revoker = await current().resources.controller(sessionAccount.owner);
});
it('P3-H09 one provider outage leaves another healthy and later recovers', async () => {
  const a = outageA;
  const b = outageB;
  current().modes.set(a.account.id, 'outage');
  expect((await dto(await current().request(a))).availability).toBe('provider_unavailable');
  expect((await dto(await current().request(b))).observation).toBe('observed');
  current().modes.set(a.account.id, 'ok');
  expect((await dto(await current().request(a))).observation).toBe('observed');
});
it('P3-H10 session during real native GET closes SQL first and denies stale publication', async () => {
  const account = sessionAccount;
  const hold = current().hold(account.account.id);
  const response = current().request(account);
  await hold.started;
  try {
    await current().resources.accounts.revoke(revoker);
    expect(hold.closed).toBe(false);
  } finally {
    current().release(account.account.id);
  }
  await denied(await response, 401, 'SESSION_UNAVAILABLE');
});
it('P3-A04 cross-account tokens deny with both original RootApp pairs proven positive', async () => {
  const a = await current().seed();
  const b = pairB;
  const first = await captured(a);
  const second = await captured(b);
  await current().rootRun(b, async (scope, proof) => {
    const fresh = await current().capabilities.refresh(scope, proof, second.previous);
    await expect(
      current().capabilities.project(scope, fresh, first.observation),
    ).rejects.toBeInstanceOf(ProviderAccountUnavailableError);
    expect((await current().capabilities.project(scope, fresh, second.observation)).accountId).toBe(
      b.account.id,
    );
  });
  expect((await publish(a, first)).accountId).toBe(a.account.id);
});

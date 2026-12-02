import { saveAuthArtifact } from './provider-auth-closure.js';
import { it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import {
  MessageBoxConnectorLogPageResponse,
  type ProviderAuthActionResponse,
} from '@app/contracts';
import type { ProviderAuthFixture, AuthAccount } from './provider-auth.js';

export async function authAccount(
  fixture: ProviderAuthFixture,
  provider: 'telegram' | 'whatsapp' | 'max' = 'whatsapp',
): Promise<AuthAccount> {
  const account = await fixture.seed(provider);
  if (provider === 'telegram') await fixture.configure(account);
  return account;
}
export async function startAuth(
  fixture: ProviderAuthFixture,
  account: AuthAccount,
  mode = 'qr',
): Promise<ProviderAuthActionResponse> {
  await fixture.mode(account, mode);
  const state = await fixture.state(account);
  return fixture.action(account, 'start', { expectedRevision: state.revision });
}
export async function calls(fixture: ProviderAuthFixture): Promise<number> {
  const result = z
    .object({ calls: z.array(z.object({ accountId: z.uuid(), action: z.string() })) })
    .parse(await fixture.current().command({ command: 'stats' }));
  return result.calls.length;
}
export async function expire(fixture: ProviderAuthFixture, account: AuthAccount): Promise<void> {
  await fixture.accounts.run(
    account.owner,
    account.id,
    async () => {
      await fixture.accounts.access.database.admin.query(
        'UPDATE connections.provider_auth SET expires_at=$1 WHERE tenant_id=$2 AND account_id=$3',
        [new Date(Date.now() - 1000), account.scenario.tenantId, account.id],
      );
    },
    { mode: 'exclusive' },
  );
}
export async function secretStep(
  fixture: ProviderAuthFixture,
  account: AuthAccount,
  prior: ProviderAuthActionResponse,
  action: 'code' | 'password',
): Promise<ProviderAuthActionResponse> {
  const value = randomBytes(16).toString('hex');
  const body = {
    expectedRevision: prior.state.revision,
    attemptId: prior.state.attemptId,
    [action]: value,
  };
  const result = await fixture.action(account, action, body);
  if (JSON.stringify(result).includes(value)) throw new Error('Secret echo');
  return result;
}

export function accountLogResponse(
  fixture: ProviderAuthFixture,
  account: AuthAccount,
  viewer = account,
): Promise<Response> {
  const url = fixture.current().origin + '/api/v1/provider-accounts/' + account.id + '/logs';
  return fetch(url + '?level=error', {
    headers: { cookie: 'mb_session=' + viewer.scenario.cookie },
  });
}
export async function errorLogs(
  fixture: ProviderAuthFixture,
  account: AuthAccount,
): Promise<MessageBoxConnectorLogPageResponse['items']> {
  const response = await accountLogResponse(fixture, account);
  expect(response.status).toBe(200);
  return MessageBoxConnectorLogPageResponse.parse(await response.json()).items;
}

export function registerAuthFaultCases(current: () => ProviderAuthFixture): void {
  registerFault0(current);
  registerFault1(current);
  registerFault2(current);
  registerFault3(current);
  registerFault4(current);
  registerJournalFailure(current);
}
function registerFault0(current: () => ProviderAuthFixture): void {
  it('denies a revoked principal after the provider callback fence', async () => {
    const account = await authAccount(current());
    const controller = await current().accounts.controller(account.scenario);
    await authCallbackRace(current(), account, () => current().accounts.revoke(controller));
  }, 30000);
}
function registerFault1(current: () => ProviderAuthFixture): void {
  it('does not restore connected from historical first time during credentials update', async () => {
    const account = await authAccount(current(), 'telegram');
    const connected = await startAuth(current(), account, 'connected');
    await current().accounts.run(
      account.owner,
      account.id,
      async () => {
        await current().accounts.access.database.admin.query(
          'UPDATE connections.provider_auth SET phase=$1 WHERE tenant_id=$2 AND account_id=$3',
          ['error', account.scenario.tenantId, account.id],
        );
      },
      { mode: 'exclusive' },
    );
    const changed = await current().action(account, 'credentials', {
      expectedRevision: connected.state.revision,
      appId: 1234,
      appHash: randomBytes(24).toString('hex'),
    });
    expect(changed.state.phase).toBe('idle');
    expect(changed.state.firstConnectedAt).toBe(connected.state.firstConnectedAt);
  }, 30000);
}
function registerFault2(current: () => ProviderAuthFixture): void {
  it('rejects a foreign private reference even under corrupted own metadata', async () => {
    const a = await authAccount(current());
    const b = await authAccount(current());
    await startAuth(current(), a, 'connected');
    await startAuth(current(), b, 'connected');
    await current().accounts.run(
      a.owner,
      a.id,
      async () => {
        await current().accounts.access.database.admin.query(
          'UPDATE connections.provider_auth SET store_reference=(SELECT store_reference FROM connections.provider_auth WHERE tenant_id=$1 AND account_id=$2) WHERE tenant_id=$3 AND account_id=$4',
          [b.scenario.tenantId, b.id, a.scenario.tenantId, a.id],
        );
      },
      { mode: 'exclusive' },
    );
    const before = await calls(current());
    expect((await current().request(a)).status).toBeGreaterThanOrEqual(500);
    expect(await calls(current())).toBe(before);
  }, 30000);
}
function registerFault3(current: () => ProviderAuthFixture): void {
  it('does not log credentials, QR or submitted code bytes', async () => {
    const account = await current().seed('telegram');
    const secret = randomBytes(24).toString('hex');
    await current().action(account, 'credentials', {
      expectedRevision: 0,
      appId: 1234,
      appHash: secret,
    });
    const qr = await startAuth(current(), account);
    expect(await current().current().logRecordCount()).toBeGreaterThan(0);
    expect(await current().current().logContains(secret)).toBe(false);
    if (!qr.qr) throw new Error('QR absent');
    expect(await current().current().logContains(qr.qr)).toBe(false);
  }, 30000);
}
function registerFault4(current: () => ProviderAuthFixture): void {
  it('rejects expired code and unissued query cursor without effect', async () => {
    const account = await authAccount(current());
    const started = await startAuth(current(), account, 'code');
    await expire(current(), account);
    const before = await calls(current());
    expect(
      (
        await current().request(account, 'code', {
          expectedRevision: started.state.revision,
          attemptId: started.state.attemptId,
          code: randomBytes(12).toString('hex'),
        })
      ).status,
    ).toBe(409);
    expect(
      (await current().request(account, undefined, undefined, { query: '?cursor=unissued' }))
        .status,
    ).toBe(400);
    expect(await calls(current())).toBe(before);
  }, 30000);
}

export async function authCallbackRace(
  fixture: ProviderAuthFixture,
  account: AuthAccount,
  mutate: () => Promise<unknown>,
): Promise<void> {
  const beforeFiles = (await fixture.graphHashes()).length;
  await fixture.mode(account, 'hold');
  const pending = fixture.request(account, 'start', { expectedRevision: 0 });
  let consumed = false;
  try {
    await fixture.current().waitHeld(account.id);
    await fixture.current().command({ command: 'release', accountId: account.id });
    await fixture.current().waitFinal(account.id);
    await mutate();
    const afterMutation = await fixture.observation(account);
    await fixture.current().command({ command: 'release-final', accountId: account.id });
    const response = await pending;
    await response.arrayBuffer();
    consumed = true;
    const afterResponse = await fixture.observation(account);
    const retained = (await fixture.graphHashes()).length > beforeFiles;
    await saveAuthArtifact('race-' + account.id + '.json', {
      tenantId: account.scenario.tenantId,
      accountId: account.id,
      mutationCommittedBeforeFinalTransaction: true,
      afterMutation,
      afterResponse,
      responseStatus: response.status,
      privateFilesRetained: retained,
    });
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(afterResponse.phase).toBe('uncertain');
    expect(afterResponse.nativeConnected).not.toBe(true);
    expect(afterResponse.firstConnectedAt).toBeNull();
    expect(retained).toBe(true);
    expect((await fixture.request(account)).status).toBeGreaterThanOrEqual(400);
  } finally {
    await fixture.current().command({ command: 'release', accountId: account.id });
    await fixture.current().command({ command: 'release-final', accountId: account.id });
    const response = await pending;
    if (!consumed) await response.arrayBuffer();
  }
}

function registerJournalFailure(current: () => ProviderAuthFixture): void {
  it('keeps auth state committed when the optional PostgreSQL journal insert fails', async () => {
    const account = await authAccount(current());
    const admin = current().accounts.access.database.admin;
    await admin.query('REVOKE INSERT ON TABLE audit.account_logs FROM mb4_runtime');
    try {
      const failed = await startAuth(current(), account, 'throw');
      expect(failed.state.phase).toBe('uncertain');
      expect((await current().state(account)).revision).toBe(failed.state.revision);
      expect(await errorLogs(current(), account)).toEqual([]);
    } finally {
      await admin.query('GRANT INSERT ON TABLE audit.account_logs TO mb4_runtime');
    }
    const state = await current().state(account);
    expect(
      (await current().action(account, 'recover', { expectedRevision: state.revision })).state
        .phase,
    ).toBe('error');
    expect(await errorLogs(current(), account)).toMatchObject([{ code: 'connector_unavailable' }]);
  }, 30000);
}

import { registerAuthFaultCases, authCallbackRace } from '../fixtures/provider-auth-cases.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID, randomBytes } from 'node:crypto';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import { openProviderAuthFixture, type ProviderAuthFixture } from '../fixtures/provider-auth.js';
import { authPins, saveAuthArtifact, privateFiles } from '../fixtures/provider-auth-closure.js';
import {
  accountLogResponse,
  authAccount,
  errorLogs,
  startAuth,
  calls,
  expire,
  secretStep,
} from '../fixtures/provider-auth-cases.js';

let fixture: ProviderAuthFixture | undefined;
let pins: Readonly<Record<string, string>> = {};
function current(): ProviderAuthFixture {
  if (!fixture) throw new Error('Fixture missing');
  return fixture;
}
beforeAll(async () => {
  pins = await authPins();
  fixture = await openProviderAuthFixture();
  await fixture.start();
}, 30000);
afterAll(async () => {
  try {
    await fixture?.close();
  } finally {
    const after = await authPins();
    const stable = JSON.stringify(pins) === JSON.stringify(after);
    await saveAuthArtifact('closure-' + randomUUID() + '.json', {
      pins,
      count: Object.keys(pins).length,
      stable,
    });
    expect(stable).toBe(true);
  }
}, 30000);

it.each(['telegram', 'whatsapp', 'max'] as const)(
  'isolates two %s accounts and expires without read effects',
  async (provider) => {
    const a = await authAccount(current(), provider);
    const b = await authAccount(current(), provider);
    const first = await startAuth(current(), a);
    const second = await startAuth(current(), b);
    expect(first.state.phase).toBe('waiting_qr');
    expect(second.state.phase).toBe('waiting_qr');
    expect(Boolean(first.qr && second.qr && first.qr !== second.qr)).toBe(true);
    const before = await calls(current());
    expect((await current().state(a)).attemptId).toBe(first.state.attemptId);
    await expire(current(), a);
    expect((await current().state(a)).phase).toBe('expired');
    expect((await current().state(b)).phase).toBe('waiting_qr');
    expect(await calls(current())).toBe(before);
  },
  30000,
);
it('refresh replaces only its own current generation and rejects active start reset', async () => {
  const a = await authAccount(current());
  const first = await startAuth(current(), a);
  expect(
    (await current().request(a, 'start', { expectedRevision: first.state.revision })).status,
  ).toBe(409);
  const refreshed = await current().action(a, 'refresh', {
    expectedRevision: first.state.revision,
  });
  expect(refreshed.state.generation).toBe(first.state.generation + 1);
  expect(refreshed.state.attemptId === first.state.attemptId).toBe(false);
  expect(Boolean(refreshed.qr && refreshed.qr !== first.qr)).toBe(true);
}, 30000);
it('allows explicit start of truly expired flow without read regeneration', async () => {
  const a = await authAccount(current());
  const first = await startAuth(current(), a);
  await expire(current(), a);
  const restarted = await current().action(a, 'start', { expectedRevision: first.state.revision });
  expect(restarted.state.generation).toBe(first.state.generation + 1);
}, 30000);
it('keeps code and password attempts distinct and never echoes secret inputs', async () => {
  const a = await authAccount(current(), 'telegram');
  const started = await startAuth(current(), a, 'password');
  expect(started.state.phase).toBe('waiting_code');
  const code = await secretStep(current(), a, started, 'code');
  expect(code.state.phase).toBe('waiting_password');
  const password = await secretStep(current(), a, code, 'password');
  expect(password.state.phase).toBe('connected');
  expect(password.state.firstConnectedAt !== null).toBe(true);
}, 30000);
it('rejects stale or wrong secret phase before provider calls', async () => {
  const a = await authAccount(current(), 'max');
  const state = await startAuth(current(), a, 'code');
  const before = await calls(current());
  const body = {
    expectedRevision: state.state.revision,
    attemptId: randomUUID(),
    code: randomBytes(8).toString('hex'),
  };
  expect((await current().request(a, 'code', body)).status).toBe(409);
  expect(
    (
      await current().request(a, 'password', {
        ...body,
        code: undefined,
        password: randomBytes(8).toString('hex'),
      })
    ).status,
  ).toBe(409);
  expect(await calls(current())).toBe(before);
}, 30000);
it('keeps Telegram credentials write-only with credentials-required distinction', async () => {
  const a = await current().seed('telegram');
  expect((await startAuth(current(), a)).state.phase).toBe('credentials_required');
  const value = randomBytes(24).toString('hex');
  const state = await current().state(a);
  const response = await current().request(a, 'credentials', {
    expectedRevision: state.revision,
    appId: 1234,
    appHash: value,
  });
  const text = await response.text();
  expect(response.status).toBe(201);
  expect(text.includes(value)).toBe(false);
  expect((await current().state(a)).credentialsConfigured).toBe(true);
}, 30000);
it('rejects app credentials without changing WhatsApp QR state or exposing the hash', async () => {
  const account = await authAccount(current(), 'whatsapp');
  const { state } = await startAuth(current(), account);
  const before = await calls(current());
  const appHash = randomBytes(24).toString('hex');
  const body = { expectedRevision: state.revision, appId: 1234, appHash };
  const response = await current().request(account, 'credentials', body);
  expect(response.status).toBe(409);
  expect((await response.text()).includes(appHash)).toBe(false);
  expect(await current().current().logContains(appHash)).toBe(false);
  expect(await current().state(account)).toEqual(state);
  expect(await calls(current())).toBe(before);
}, 30000);
it('denies foreign and unknown account selectors without writes or provider effects', async () => {
  const a = await authAccount(current());
  const b = await authAccount(current());
  const rows = await current().rows();
  const before = await calls(current());
  expect((await current().request(a, undefined, undefined, { id: b.id })).status).toBe(404);
  expect((await current().request(a, 'start', { expectedRevision: 0 }, { id: b.id })).status).toBe(
    404,
  );
  expect((await current().request(a, undefined, undefined, { id: randomUUID() })).status).toBe(404);
  expect(await current().rows()).toBe(rows);
  expect(await calls(current())).toBe(before);
}, 30000);
it('denies manager, dialog bearer and missing CSRF without side effects', async () => {
  const a = await current().seed('whatsapp', 'manager');
  const b = await authAccount(current());
  const before = await calls(current());
  expect((await current().request(a, 'start', { expectedRevision: 0 })).status).toBe(403);
  expect(
    (await current().request(b, 'start', { expectedRevision: 0 }, { csrf: false })).status,
  ).toBe(403);
  expect((await current().request(b, undefined, undefined, { bearer: true })).status).toBe(403);
  expect(await calls(current())).toBe(before);
}, 30000);
it('permits only one concurrent start claim', async () => {
  const a = await authAccount(current());
  const result = await Promise.all([
    current().request(a, 'start', { expectedRevision: 0 }),
    current().request(a, 'start', { expectedRevision: 0 }),
  ]);
  expect(result.map((response) => response.status).sort()).toEqual([201, 409]);
  await Promise.all(result.map((response) => response.arrayBuffer()));
}, 30000);
it('rejects late callback generation without publishing QR or connected', async () => {
  const a = await authAccount(current());
  const state = await startAuth(current(), a, 'stale');
  expect(state.state.phase).toBe('uncertain');
  expect(state.qr === undefined).toBe(true);
  const before = await calls(current());
  expect(
    (await current().request(a, 'start', { expectedRevision: state.state.revision })).status,
  ).toBe(409);
  expect(await calls(current())).toBe(before);
}, 30000);
it('journals a safe provider auth failure and throttles a repeat for the same tenant account', async () => {
  const a = await authAccount(current(), 'max');
  const b = await authAccount(current());
  const waiting = await startAuth(current(), a, 'code');
  await current().mode(a, 'throw');
  const canary = randomBytes(16).toString('hex');
  const failed = await current().action(a, 'code', {
    expectedRevision: waiting.state.revision,
    attemptId: waiting.state.attemptId,
    code: canary,
  });
  expect(failed.state.phase).toBe('uncertain');
  expect(JSON.stringify(failed)).not.toContain(canary);
  const before = await calls(current());
  expect((await current().state(a)).phase).toBe('uncertain');
  expect(await calls(current())).toBe(before);

  const repeated = await current().action(a, 'recover', {
    expectedRevision: failed.state.revision,
  });
  expect(repeated.state.phase).toBe('error');
  const own = await errorLogs(current(), a);
  expect(own).toMatchObject([
    {
      operation: 'auth_command',
      direction: 'system',
      outcome: 'error',
      level: 'error',
      code: 'connector_unavailable',
      httpStatus: null,
    },
  ]);
  expect(JSON.stringify(own)).not.toContain(canary);
  expect(await current().current().logContains(canary)).toBe(false);
  expect(await errorLogs(current(), b)).toEqual([]);
  const foreign = await accountLogResponse(current(), a, b);
  expect(foreign.status).toBe(404);
  expect(await foreign.text()).not.toContain('connector_unavailable');
}, 30000);
it('rolls back failed DB completion and recovers the same private graph', async () => {
  const a = await authAccount(current());
  await current().mode(a, 'connected');
  await current().current().command({ command: 'fault', accountId: a.id });
  const failed = await current().request(a, 'start', { expectedRevision: 0 });
  expect(failed.status).toBe(500);
  await failed.arrayBuffer();
  const state = await current().state(a);
  expect(state.phase).toBe('uncertain');
  expect(state.revision).toBe(1);
  expect((await current().observation(a)).nativeConnected).toBe(false);
  expect(await errorLogs(current(), a)).toMatchObject([
    { operation: 'auth_command', outcome: 'error', code: 'operation_rejected' },
  ]);
  await current().current().command({ command: 'fault' });
  const recovered = await current().action(a, 'recover', { expectedRevision: state.revision });
  expect(recovered.state.phase).toBe('connected');
  expect(recovered.state.firstConnectedAt !== null).toBe(true);
}, 30000);
it('preserves first connection and graph through compiled process restart and reload', async () => {
  const a = await authAccount(current(), 'max');
  const connected = await startAuth(current(), a, 'connected');
  const hashes = await current().graphHashes();
  const before = await calls(current());
  const repeated = await current().action(a, 'start', {
    expectedRevision: connected.state.revision,
  });
  expect(repeated.state.firstConnectedAt).toBe(connected.state.firstConnectedAt);
  expect(await calls(current())).toBe(before);
  await current().restart();
  expect((await current().state(a)).firstConnectedAt).toBe(connected.state.firstConnectedAt);
  expect(await current().graphHashes()).toEqual(hashes);
  const recovered = await current().action(a, 'recover', {
    expectedRevision: connected.state.revision,
  });
  expect(recovered.state.firstConnectedAt).toBe(connected.state.firstConnectedAt);
}, 30000);
it('blocks private root permission faults without connected success', async () => {
  const a = await authAccount(current());
  await chmod(current().privateRoot, 0o755);
  try {
    expect((await startAuth(current(), a, 'connected')).state.phase).toBe('uncertain');
  } finally {
    await chmod(current().privateRoot, 0o700);
  }
}, 30000);
it('blocks missing or corrupted committed store without regenerating identity', async () => {
  const a = await authAccount(current());
  await startAuth(current(), a, 'connected');
  const files = await privateFiles(current().privateRoot);
  const metadata = await current().accounts.access.database.admin.query<{
    store_reference: string;
  }>('SELECT store_reference FROM connections.provider_auth WHERE tenant_id=$1 AND account_id=$2', [
    a.scenario.tenantId,
    a.id,
  ]);
  const reference = metadata.rows[0]?.store_reference;
  if (!reference) throw new Error('Private reference missing');
  const path = files.find((entry) => entry.endsWith('/' + reference));
  if (!path) throw new Error('Private graph missing');
  const old = await readFile(path);
  await writeFile(path, 'invalid-private-fixture');
  try {
    expect((await current().request(a)).status).toBeGreaterThanOrEqual(500);
  } finally {
    await writeFile(path, old);
  }
}, 30000);
it('does not publish late success after disable and preserves private files', async () => {
  const a = await authAccount(current());
  await authCallbackRace(current(), a, () =>
    current().accounts.change(a.owner, a.id, {
      kind: 'set_enabled',
      expectedVersion: 0,
      enabled: false,
    }),
  );
}, 30000);

registerAuthFaultCases(current);

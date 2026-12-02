import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxConversationResolveResponse,
  type MessageBoxErrorCode,
} from '@app/contracts';
import {
  nativeResult,
  saveResolveDialog,
  seedResolve,
  snapshotResolve,
  type ResolveScenario,
} from '../fixtures/conversation-resolve.js';
import {
  bootResolveHttp,
  phone,
  publicOrigin,
  resolveHttpHeaders,
  resolvePath,
  telegram,
  username,
  type ResolveHttpFixture,
} from '../fixtures/conversation-resolve-http.js';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';

let database: ProviderAccountsFixture;
let http: ResolveHttpFixture;
let closeApp: (() => Promise<void>) | undefined;
let closeDatabase: (() => Promise<unknown>) | undefined;
const db = () => database.access.database.admin;
const seed = (kind?: ResolveScenario['kind']) => seedResolve(database, kind);
const snapshot = (scenario: ResolveScenario) => snapshotResolve(database, scenario);
const headersFor = (scenario: ResolveScenario) => resolveHttpHeaders(database, scenario);
const request = (scenario: ResolveScenario, address: unknown = phone) => ({
  accountId: scenario.accountId,
  address,
});

beforeAll(async () => {
  database = await openProviderAccountsFixture();
  closeDatabase = () => database.close();
  vi.stubEnv('DATABASE_URL', database.access.database.runtimeUrl);
  vi.stubEnv('LOCAL_AUTH_PUBLIC_ORIGIN', publicOrigin);
  http = await bootResolveHttp();
  closeApp = () => http.app.close();
}, 30000);

afterAll(async () => {
  try {
    await closeApp?.();
  } finally {
    await closeDatabase?.();
    vi.unstubAllEnvs();
  }
}, 30000);

type Reply = Awaited<ReturnType<ResolveHttpFixture['post']>>;
function expectError(reply: Reply, status: number, code: MessageBoxErrorCode): void {
  expect(reply.status).toBe(status);
  expect(reply.noStore).toBe('no-store');
  const parsed = MessageBoxApiError.parse(reply.body);
  expect(parsed.error.code).toBe(code);
  expect(Object.keys(parsed.error).sort()).toEqual(['code', 'correlationId', 'message']);
}

const payloadCases = [
  { title: 'tenant', data: { tenantId: randomUUID() } },
  { title: 'role', data: { role: 'tenant_admin' } },
  { title: 'provider', data: { provider: 'telegram' } },
  { title: 'malformed UUID', data: { accountId: 'untrusted' } },
  { title: 'unknown tag type', data: { address: { kind: 'tag', value: 'FixtureUser' } } },
  { title: 'nested account', data: { address: { ...phone, accountId: randomUUID() } } },
  { title: 'non-E.164 input', data: { address: { ...phone, value: '2025550101' } } },
  { title: 'username whitespace', data: { address: { ...username, value: 'Fixture User' } } },
];

it.each(payloadCases)(
  'validates strict request fields at the HTTP boundary ($title)',
  async ({ data }) => {
    const scenario = await seed();
    const backend = http.bind(scenario);
    const headers = await headersFor(scenario);
    const reply = await http.post(resolvePath, headers, { ...request(scenario), ...data });
    expectError(reply, 400, 'VALIDATION_FAILED');
    expect(backend.calls).toEqual([]);
    expect(await snapshot(scenario)).toEqual([]);
  },
);

it('rejects query parameters and non-JSON mutation payloads before looking up an address', async () => {
  const scenario = await seed();
  const backend = http.bind(scenario);
  const headers = await headersFor(scenario);
  expectError(
    await http.post(resolvePath + '?tenant=foreign', headers, request(scenario)),
    400,
    'VALIDATION_FAILED',
  );
  headers.set('content-type', 'text/plain');
  expectError(await http.post(resolvePath, headers, request(scenario)), 400, 'VALIDATION_FAILED');
  expect(backend.calls).toEqual([]);
  expect(await snapshot(scenario)).toEqual([]);
});

const credentialCases = [
  { key: 'origin', value: null, status: 403, code: 'ACCESS_DENIED' },
  { key: 'origin', value: publicOrigin + '/', status: 403, code: 'ACCESS_DENIED' },
  { key: 'origin', value: 'https://other.example.invalid', status: 403, code: 'ACCESS_DENIED' },
  { key: 'x-csrf-token', value: null, status: 403, code: 'ACCESS_DENIED' },
  { key: 'x-csrf-token', value: 'InvalidCsrfValue', status: 403, code: 'ACCESS_DENIED' },
  {
    key: 'authorization',
    value: 'Bearer SyntheticExternalCredential',
    status: 403,
    code: 'ACCESS_DENIED',
  },
  { key: 'cookie', value: null, status: 401, code: 'SESSION_UNAVAILABLE' },
  {
    key: 'cookie',
    value: 'mb_platform_session=synthetic',
    status: 401,
    code: 'SESSION_UNAVAILABLE',
  },
] as const;

it.each(credentialCases)(
  'requires active local cookie mutation proof ($key $value)',
  async (variant) => {
    const scenario = await seed();
    const backend = http.bind(scenario);
    const headers = await headersFor(scenario);
    if (variant.value === null) headers.delete(variant.key);
    else headers.set(variant.key, variant.value);
    const reply = await http.post(resolvePath, headers, request(scenario));
    expectError(reply, variant.status, variant.code);
    expect(backend.calls).toEqual([]);
    expect(await snapshot(scenario)).toEqual([]);
  },
);

it('converges concurrent Telegram phone and username requests on the same SQL target', async () => {
  const scenario = await seed();
  const backend = http.bind(scenario);
  const headers = await headersFor(scenario);
  const [first, second] = await Promise.all([
    http.post(resolvePath, headers, request(scenario)),
    http.post(resolvePath, headers, request(scenario, username)),
  ]);
  expect(first.status).toBe(200);
  expect(first.noStore).toBe('no-store');
  const target = MessageBoxConversationResolveResponse.parse(first.body);
  expect(second).toEqual(first);
  const before = await snapshot(scenario);
  expect(await http.post(resolvePath, headers, request(scenario))).toEqual(first);
  expect(await snapshot(scenario)).toEqual(before);
  expect(before.map((row) => row.name)).toEqual(['conversations', 'subjects']);
  expect(before[0]?.data).toMatchObject({
    id: target.conversation_id,
    subject_id: target.subject_id,
    external_id: telegram.peerId,
  });
  expect(backend.calls).toHaveLength(3);
});

const maxIdentity = { provider: 'max', chatId: '-9007199254740993054', peerId: '9007199254740998' };
const waPhone = '12025550101@s.whatsapp.net';
const waLid = '987654321@lid';

it('resolves MAX phone with independent chat and peer IDs', async () => {
  const scenario = await seed('max');
  http.bind(scenario, (input) => nativeResult(input, maxIdentity));
  const reply = await http.post(resolvePath, await headersFor(scenario), request(scenario));
  expect(reply.status).toBe(200);
  const target = MessageBoxConversationResolveResponse.parse(reply.body);
  const rows = await snapshot(scenario);
  expect(rows.map((row) => row.name)).toEqual(['conversations', 'subjects']);
  expect(rows[0]?.data).toMatchObject({
    id: target.conversation_id,
    external_id: maxIdentity.chatId,
    identity: { external_peer_id: maxIdentity.peerId },
  });
});

it('resolves a proven WhatsApp LID and refuses an unproven alias duplicate', async () => {
  const scenario = await seed('whatsapp');
  const headers = await headersFor(scenario);
  http.bind(scenario, (input) =>
    nativeResult(input, {
      provider: 'whatsapp',
      jid: waLid,
      association: {
        account: input.route.account,
        runtimeEpoch: input.runtimeEpoch,
        pn: waPhone,
        lid: waLid,
        pnForLid: waPhone,
        lidForPn: waLid,
      },
    }),
  );
  const reply = await http.post(resolvePath, headers, request(scenario));
  expect(reply.status).toBe(200);
  const target = MessageBoxConversationResolveResponse.parse(reply.body);
  const before = await snapshot(scenario);
  expect(before.map((row) => row.name)).toEqual(['conversations', 'subjects']);
  expect(before[0]?.data).toMatchObject({ id: target.conversation_id, external_id: waLid });
  http.bind(scenario, (input) => nativeResult(input, { provider: 'whatsapp', jid: waPhone }));
  expectError(
    await http.post(resolvePath, headers, request(scenario)),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  expect(await snapshot(scenario)).toEqual(before);
});

it.each(['whatsapp', 'max'] as const)(
  'rejects username on %s without provider lookup',
  async (kind) => {
    const scenario = await seed(kind);
    const backend = http.bind(scenario);
    expectError(
      await http.post(resolvePath, await headersFor(scenario), request(scenario, username)),
      422,
      'VALIDATION_FAILED',
    );
    expect(backend.calls).toEqual([]);
    expect(await snapshot(scenario)).toEqual([]);
  },
);

it('fails closed for missing, false and unknown provider capabilities', async () => {
  const scenario = await seed();
  const headers = await headersFor(scenario);
  const resolve = () => http.post(resolvePath, headers, request(scenario));
  expectError(await resolve(), 503, 'DEPENDENCY_UNAVAILABLE');
  const backend = http.bind(scenario);
  backend.resolve = false;
  expectError(await resolve(), 422, 'VALIDATION_FAILED');
  backend.resolve = null;
  expectError(await resolve(), 503, 'DEPENDENCY_UNAVAILABLE');
  backend.resolve = true;
  backend.startConversation = false;
  expectError(await resolve(), 503, 'DEPENDENCY_UNAVAILABLE');
  backend.startConversation = true;
  backend.readiness = 'unavailable';
  expectError(await resolve(), 503, 'DEPENDENCY_UNAVAILABLE');
  expect(backend.calls).toEqual([]);
  expect(await snapshot(scenario)).toEqual([]);
});

it('uses tenant scope from the cookie and hides a foreign account', async () => {
  const first = await seed();
  const second = await seed();
  const backend = http.bind(second);
  const foreign = await saveResolveDialog(database, second, telegram.peerId);
  const before = await snapshot(second);
  const reply = await http.post(resolvePath, await headersFor(first), request(second));
  expectError(reply, 404, 'RESOURCE_UNAVAILABLE');
  expect(reply.text).not.toContain(foreign.subjectId);
  expect(backend.calls).toEqual([]);
  expect(await snapshot(first)).toEqual([]);
  expect(await snapshot(second)).toEqual(before);
});

it('keeps hidden existing subjects hidden without creating an alternate target', async () => {
  const scenario = await seed();
  const group = randomUUID();
  await db().query("INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Hidden resolve')", [
    group,
    scenario.actor.tenantId,
  ]);
  const hidden = await saveResolveDialog(database, scenario, telegram.peerId, { group });
  const backend = http.bind(scenario);
  const before = await snapshot(scenario);
  const reply = await http.post(resolvePath, await headersFor(scenario), request(scenario));
  expectError(reply, 404, 'RESOURCE_UNAVAILABLE');
  expect(reply.text).not.toContain(hidden.conversationId);
  expect(backend.calls).toHaveLength(1);
  expect(await snapshot(scenario)).toEqual(before);
});

it('requires a connected account and current send eligibility before lookup', async () => {
  const scenario = await seed();
  const backend = http.bind(scenario);
  const headers = await headersFor(scenario);
  const resolve = () => http.post(resolvePath, headers, request(scenario));
  const values = [scenario.actor.tenantId, scenario.accountId];
  await db().query(
    'UPDATE connections.accounts SET native_connected=false WHERE tenant_id=$1 AND id=$2',
    values,
  );
  expectError(await resolve(), 404, 'RESOURCE_UNAVAILABLE');
  await db().query(
    'UPDATE connections.accounts SET native_connected=true WHERE tenant_id=$1 AND id=$2',
    values,
  );
  await db().query(
    "UPDATE access.user_send_policies SET mode='selected' WHERE tenant_id=$1 AND user_id=$2",
    [scenario.actor.tenantId, scenario.actor.actorId],
  );
  expectError(await resolve(), 404, 'RESOURCE_UNAVAILABLE');
  expect(backend.calls).toEqual([]);
  expect(await snapshot(scenario)).toEqual([]);
});

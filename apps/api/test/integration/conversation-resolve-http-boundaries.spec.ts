import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxConversationResolveResponse,
  MessageBoxOutgoingCommandResponse,
  MessageBoxSessionCommandResponse,
  type MessageBoxErrorCode,
} from '@app/contracts';
import {
  nativeResult,
  seedResolve,
  snapshotResolve,
  type NativeLookup,
  type ResolveScenario,
} from '../fixtures/conversation-resolve.js';
import {
  bootResolveHttp,
  phone,
  publicOrigin,
  resolveHttpHeaders,
  resolvePath,
  telegram,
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
async function allowOutgoing(scenario: ResolveScenario): Promise<void> {
  await db().query(
    "UPDATE connections.accounts SET accept_messages_after='2026-01-01T00:00:00Z' WHERE tenant_id=$1 AND id=$2",
    [scenario.actor.tenantId, scenario.accountId],
  );
}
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

it('revalidates the CSRF proof after provider I/O and closes late success', async () => {
  const scenario = await seed();
  const controller = await database.controller(scenario.actor);
  const headers = await headersFor(scenario);
  const backend = http.bind(scenario, async (input) => {
    await database.access.run(controller, 'exclusive', () =>
      db().query(
        'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE tenant_id=$2 AND id=$3',
        [Buffer.alloc(32, 99), scenario.actor.tenantId, scenario.actor.sessionId],
      ),
    );
    return nativeResult(input, telegram);
  });
  expectError(await http.post(resolvePath, headers, request(scenario)), 403, 'ACCESS_DENIED');
  expectError(await http.post(resolvePath, headers, request(scenario)), 403, 'ACCESS_DENIED');
  expect(backend.calls).toHaveLength(1);
  expect(await snapshot(scenario)).toEqual([]);
});

const privateMarker = 'synthetic-provider-private-marker';
const lookupFaults = [
  {
    title: 'empty',
    status: 404,
    code: 'RESOURCE_UNAVAILABLE',
    lookup: (input: NativeLookup) => ({
      ...nativeResult(input, telegram),
      result: { status: 'not_found', privateMarker },
    }),
  },
  {
    title: 'malformed identity',
    status: 404,
    code: 'RESOURCE_UNAVAILABLE',
    lookup: (input: NativeLookup) => nativeResult(input, { ...telegram, peerId: privateMarker }),
  },
  {
    title: 'wrong epoch',
    status: 404,
    code: 'RESOURCE_UNAVAILABLE',
    lookup: (input: NativeLookup) => ({
      ...nativeResult(input, telegram),
      runtimeEpoch: privateMarker,
    }),
  },
  {
    title: 'provider error',
    status: 503,
    code: 'DEPENDENCY_UNAVAILABLE',
    lookup: () => {
      throw new Error(privateMarker);
    },
  },
  {
    title: 'timeout',
    status: 503,
    code: 'DEPENDENCY_UNAVAILABLE',
    lookup: () => new Promise<never>(() => undefined),
  },
] as const;

it.each(lookupFaults)('does not disclose private provider data after $title', async (fault) => {
  const scenario = await seed();
  const backend = http.bind(scenario, fault.lookup);
  const reply = await http.post(resolvePath, await headersFor(scenario), request(scenario));
  expectError(reply, fault.status, fault.code);
  expect(reply.text).not.toContain(privateMarker);
  expect(reply.text).not.toContain(phone.value);
  expect(backend.calls).toHaveLength(1);
  expect(await snapshot(scenario)).toEqual([]);
});

it('queues the first Send only after a separate explicit Start through HTTP', async () => {
  const scenario = await seed();
  const backend = http.bind(scenario);
  await allowOutgoing(scenario);

  const headers = await headersFor(scenario);
  const resolved = await http.post(resolvePath, headers, request(scenario));
  expect(resolved.status).toBe(200);
  const target = MessageBoxConversationResolveResponse.parse(resolved.body);
  const before = await snapshot(scenario);
  expect(before.map((row) => row.name)).toEqual(['conversations', 'subjects']);
  const command = {
    subject_id: target.subject_id,
    conversation_id: target.conversation_id,
    account_id: scenario.accountId,
    session_id: randomUUID(),
    expected_version: 0,
    expected_assignment_version: 0,
    dialog_generation: 0,
    idempotency_key: randomUUID(),
    text: 'Synthetic first message',
  };
  const sendsPath = '/api/v1/messages';
  expectError(await http.post(sendsPath, headers, command), 409, 'OWNERSHIP_CHANGED');
  expect(await snapshot(scenario)).toEqual(before);
  const started = await http.post(
    '/api/v1/subjects/' + target.subject_id + '/session-commands',
    headers,
    {
      action: 'start',
      expected_version: 0,
      dialog_generation: 0,
      group_id: scenario.group,
      idempotency_key: randomUUID(),
    },
  );
  const { current } = MessageBoxSessionCommandResponse.parse(started.body);
  expect(started.status).toBe(200);
  if (current.responsibility?.state !== 'active') throw new Error('Expected active responsibility');
  expect(current.responsibility.owner_user_id).toBe(scenario.actor.actorId);
  expect(
    (await snapshot(scenario)).filter(
      (row) => row.name === 'messages' || row.name === 'outgoing_outbox',
    ),
  ).toEqual([]);
  const queued = await http.post(sendsPath, headers, {
    ...command,
    session_id: current.responsibility.session_id,
    expected_version: current.subject_version,
    expected_assignment_version: current.assignment_version,
    dialog_generation: current.dialog_generation,
  });
  expect(queued.status).toBe(202);
  expect(MessageBoxOutgoingCommandResponse.parse(queued.body).status).toBe('queued');
  const rows = await snapshot(scenario);
  expect(rows.filter((row) => row.name === 'messages')).toHaveLength(1);
  expect(rows.filter((row) => row.name === 'send_attempts')).toHaveLength(1);
  expect(rows.filter((row) => row.name === 'outgoing_outbox')).toHaveLength(1);
  expect(backend.calls).toHaveLength(1);
});

it('preserves a different operator’s active responsibility and refuses Send under it', async () => {
  const scenario = await seed();
  const backend = http.bind(scenario);
  const headers = await headersFor(scenario);
  await allowOutgoing(scenario);
  const owner = await database.controller(scenario.actor);
  const ownerHeaders = await headersFor({ ...scenario, actor: owner });
  await db().query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), owner.tenantId, owner.actorId, scenario.group],
  );
  const first = await http.post(resolvePath, headers, request(scenario));
  expect(first.status).toBe(200);
  const target = MessageBoxConversationResolveResponse.parse(first.body);
  const started = await http.post(
    '/api/v1/subjects/' + target.subject_id + '/session-commands',
    ownerHeaders,
    {
      action: 'start',
      expected_version: 0,
      dialog_generation: 0,
      group_id: scenario.group,
      idempotency_key: randomUUID(),
    },
  );
  expect(started.status).toBe(200);
  const { current } = MessageBoxSessionCommandResponse.parse(started.body);
  if (current.responsibility?.state !== 'active') throw new Error('Expected active responsibility');
  expect(current.responsibility.owner_user_id).toBe(owner.actorId);
  const before = await snapshot(scenario);
  expect(await http.post(resolvePath, headers, request(scenario))).toEqual(first);
  const send = await http.post('/api/v1/messages', headers, {
    subject_id: target.subject_id,
    conversation_id: target.conversation_id,
    account_id: scenario.accountId,
    session_id: current.responsibility.session_id,
    expected_version: current.subject_version,
    expected_assignment_version: current.assignment_version,
    dialog_generation: current.dialog_generation,
    idempotency_key: randomUUID(),
    text: 'Synthetic attempt under a different owner',
  });
  expectError(send, 409, 'OWNERSHIP_CHANGED');
  expect(await snapshot(scenario)).toEqual(before);
  expect(backend.calls).toHaveLength(2);
});

it('rejects a provider reply after the caller’s local session is revoked', async () => {
  const scenario = await seed();
  const controller = await database.controller(scenario.actor);
  const headers = await headersFor(scenario);
  const backend = http.bind(scenario, async (input) => {
    await database.revoke(controller);
    return nativeResult(input, telegram);
  });
  const reply = await http.post(resolvePath, headers, request(scenario));
  expectError(reply, 401, 'SESSION_UNAVAILABLE');
  expectError(await http.post(resolvePath, headers, request(scenario)), 401, 'SESSION_UNAVAILABLE');
  expect(backend.calls).toHaveLength(1);
  expect(await snapshot(scenario)).toEqual([]);
});

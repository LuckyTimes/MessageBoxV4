import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { ProviderDirectResolve, type ProviderDirectResolveBackend } from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import { DialogSessionsFacade } from '#modules/messaging';
import { AppModule } from '../../src/app.module.js';
import { OutgoingCommandUseCase } from '../../src/modules/messaging/application/outgoing-command.js';
import { ResolveConversationUseCase } from '../../src/modules/messaging/application/conversation-resolve.js';
import type { ConversationResolveLookup as Lookup } from '../../src/modules/messaging/domain/conversation-resolve.js';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';

import {
  nativeResult,
  resolveMutationHeaders,
  seedResolve,
  snapshotResolve,
  type NativeLookup,
  type ResolveScenario as Scenario,
} from '../fixtures/conversation-resolve.js';

const phone = { kind: 'phone', value: '+12025550101' } as const;
const username = { kind: 'username', value: 'FixtureUser' } as const;
const origin = 'https://resolve.example.invalid';
const readinessDenied = { status: 'unavailable', reason: 'provider_unavailable' };
const denied = { status: 'unavailable', reason: 'resource_unavailable' };
const tg = { provider: 'telegram', peerId: '900719925474099301' } as const;
const max = {
  provider: 'max',
  chatId: '-9007199254740993054',
  peerId: '9007199254740998',
} as const;
const pn = '12025550101@s.whatsapp.net',
  lid = '987654321@lid';
const wa = { provider: 'whatsapp', jid: lid } as const;
const jidPair = { pn, lid, pnForLid: pn, lidForPn: lid };

let openedFixture: ProviderAccountsFixture | undefined;
let app: Awaited<ReturnType<typeof NestFactory.createApplicationContext>> | undefined;
let auth: LocalAuthenticationFacade;
let owningResolve: ResolveConversationUseCase;
let sessionCommands: DialogSessionsFacade;
let sends: OutgoingCommandUseCase;

function fixture(): ProviderAccountsFixture {
  if (!openedFixture) throw new Error('Missing fixture');
  return openedFixture;
}
const db = () => fixture().access.database.admin;

const seed = (kind?: Lookup['account']['provider']) => seedResolve(fixture(), kind);
const snapshot = (s: Scenario) => snapshotResolve(fixture(), s);

beforeAll(async () => {
  openedFixture = await openProviderAccountsFixture();
  vi.stubEnv('DATABASE_URL', fixture().access.database.runtimeUrl);
  vi.stubEnv('LOCAL_AUTH_PUBLIC_ORIGIN', origin);
  app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  owningResolve = app.get(ResolveConversationUseCase);
  sessionCommands = app.get(DialogSessionsFacade);
  sends = app.get(OutgoingCommandUseCase);
  const native = app.get(ProviderDirectResolve);
  native.register({ provider: 'telegram', current: readObservation, lookup: lookupObservation });
  native.register({ provider: 'whatsapp', current: readObservation, lookup: lookupObservation });
  native.register({ provider: 'max', current: readObservation, lookup: lookupObservation });
  auth = app.get(LocalAuthenticationFacade);
}, 30000);

afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await openedFixture?.close();
    vi.unstubAllEnvs();
  }
}, 30000);

type NativeRoute = NativeLookup['route'];

interface NativeFixture {
  epoch: string;
  identity: (input: NativeLookup) => object;
  lookup?: (input: NativeLookup) => unknown;
  currentRoute?: (route: NativeRoute) => NativeRoute;
}
const nativeFixtures = new Map<string, NativeFixture>();
const readObservation: ProviderDirectResolveBackend['current'] = (route, addressKind) => {
  const current = nativeFixtures.get(route.account.accountId);
  return current
    ? {
        route: current.currentRoute?.(route) ?? route,
        addressKind,
        readiness: 'ready',
        runtimeEpoch: current.epoch,
        resolve: true,
        startConversation: true,
      }
    : null;
};
const lookupObservation = vi.fn((input: NativeLookup) => {
  const current = nativeFixtures.get(input.route.account.accountId);
  if (!current) throw new Error('Missing synthetic runtime');
  return Promise.resolve(
    current.lookup ? current.lookup(input) : nativeResult(input, current.identity(input)),
  );
});

function nativeFixture(s: Scenario, identity: NativeFixture['identity'] = () => tg) {
  const observed: NativeFixture = { epoch: 'bound-epoch-1', identity };
  nativeFixtures.set(s.accountId, observed);
  return observed;
}
async function resolveOwning(s: Scenario, address: Lookup['address'] = phone) {
  const proof = await auth.verifyCookie(s.actor.cookie);
  return owningResolve.execute(
    proof,
    { accountId: s.accountId, address },
    new AbortController().signal,
  );
}
function nativeCalls(s: Scenario) {
  return lookupObservation.mock.calls.flatMap(([input]) =>
    input.route.account.accountId === s.accountId ? [input] : [],
  );
}

it('uses the database-bound route and creates one conversation for concurrent phone and username lookups', async () => {
  const s = await seed();
  nativeFixture(s);
  const [first, second] = await Promise.all([resolveOwning(s), resolveOwning(s, username)]);
  expect(first).toMatchObject({ status: 'resolved' });
  expect(second).toEqual(first);
  expect(await resolveOwning(s)).toEqual(first);
  const rows = await snapshot(s);
  expect(rows.map((row) => row.name)).toEqual(['conversations', 'subjects']);
  expect(rows[0]?.data).toMatchObject({
    account_id: s.accountId,
    external_id: tg.peerId,
    identity: { messenger: 'telegram', external_peer_id: tg.peerId },
  });
  const input = nativeCalls(s)[0];
  expect(input?.route).toEqual({
    account: {
      tenantId: s.actor.tenantId,
      accountId: s.accountId,
      provider: 'telegram',
      accountGeneration: 0,
      configVersion: 1,
      resourceRevision: 1,
    },
    connectorId: 'fixture-connector',
    companyId: 'Opaque-Company-AbC',
    nativeAccountId: '-009007199254740993',
    profile: 'fixture-only-not-native-runtime',
  });
});

it.each([
  { provider: 'max', identity: () => max, externalId: max.chatId, peer: max.peerId },
  {
    provider: 'whatsapp',
    identity: ({ route, runtimeEpoch }: NativeLookup) => ({
      ...wa,
      association: { account: route.account, runtimeEpoch, ...jidPair },
    }),
    externalId: lid,
    peer: lid,
  },
] as const)('creates a direct target with the canonical $provider identity', async (variant) => {
  const s = await seed(variant.provider);
  nativeFixture(s, variant.identity);
  const result = await resolveOwning(s);
  expect(result).toMatchObject({ status: 'resolved' });
  expect(await resolveOwning(s)).toEqual(result);
  const rows = await snapshot(s);
  expect(rows.map((row) => row.name)).toEqual(['conversations', 'subjects']);
  expect(rows[0]?.data).toMatchObject({
    external_id: variant.externalId,
    identity: { messenger: variant.provider, external_peer_id: variant.peer },
  });
  expect(nativeCalls(s)).toHaveLength(2);
});

it('refuses a second WhatsApp target after storing a proven PN/LID pair', async () => {
  const s = await seed('whatsapp');
  const current = nativeFixture(s, ({ route, runtimeEpoch }) => ({
    ...wa,
    association: { account: route.account, runtimeEpoch, ...jidPair },
  }));
  expect(await resolveOwning(s)).toMatchObject({ status: 'resolved' });
  const before = await snapshot(s);
  current.identity = () => ({ ...wa, jid: pn });
  await expect(resolveOwning(s)).resolves.toEqual(denied);
  expect(await snapshot(s)).toEqual(before);
});

it('refuses a missing observation and a current proof for a different connector without invoking lookup', async () => {
  const s = await seed();
  await expect(resolveOwning(s)).resolves.toEqual(readinessDenied);
  const current = nativeFixture(s);
  current.currentRoute = (route) => ({ ...route, connectorId: 'unrelated-connector' });
  await expect(resolveOwning(s)).resolves.toEqual(readinessDenied);
  expect(nativeCalls(s)).toEqual([]);
  expect(await snapshot(s)).toEqual([]);
});

it.each(['epoch', 'other account', 'other address', 'runtime restart'] as const)(
  'rejects a found response with %s mismatch before creating a target',
  async (variant) => {
    const s = await seed();
    const current = nativeFixture(s);
    current.lookup = (input) => {
      const reply = nativeResult(input, tg);
      if (variant === 'epoch') return { ...reply, runtimeEpoch: 'old-epoch' };
      if (variant === 'other account')
        return {
          ...reply,
          route: { ...input.route, account: { ...input.route.account, accountId: randomUUID() } },
        };
      if (variant === 'other address')
        return { ...reply, address: { ...phone, value: '+12025550199' } };
      current.epoch = 'bound-epoch-2';
      return reply;
    };
    await expect(resolveOwning(s)).resolves.toEqual(denied);
    expect(nativeCalls(s)).toHaveLength(1);
    expect(await snapshot(s)).toEqual([]);
  },
);

it('denies a late observation after the database route is replaced', async () => {
  const s = await seed();
  const controller = await fixture().controller(s.actor);
  const current = nativeFixture(s);
  current.lookup = async (input) => {
    await fixture().run(
      controller,
      s.accountId,
      () =>
        db().query(
          "UPDATE connections.accounts SET native_binding=jsonb_set(native_binding, '{connectorId}', to_jsonb('replacement'::text)) WHERE tenant_id=$1 AND id=$2",
          [s.actor.tenantId, s.accountId],
        ),
      { mode: 'exclusive' },
    );
    return nativeResult(input, tg);
  };
  await expect(resolveOwning(s)).resolves.toEqual(denied);
  expect(await snapshot(s)).toEqual([]);
});

it('queues a first Send only after a separate explicit start for the newly resolved subject', async () => {
  const s = await seed();
  nativeFixture(s);
  await db().query(
    "UPDATE connections.accounts SET accept_messages_after='2026-01-01T00:00:00Z' WHERE tenant_id=$1 AND id=$2",
    [s.actor.tenantId, s.accountId],
  );
  const headers = await resolveMutationHeaders(fixture(), s, origin);
  const target = await resolveOwning(s);
  if (target.status !== 'resolved') throw new Error('Missing newly resolved subject');
  const { subjectId, conversationId } = target;
  const before = await snapshot(s);
  const command = {
    subjectId,
    conversationId,
    accountId: s.accountId,
    sessionId: randomUUID(),
    expectedVersion: 0,
    expectedAssignmentVersion: 0,
    dialogGeneration: 0,
    idempotencyKey: randomUUID(),
    text: 'Synthetic first message',
    attachmentIds: [],
    consent: null,
  };
  await expect(sends.execute(headers, command)).rejects.toMatchObject({
    code: 'OWNERSHIP_CHANGED',
  });
  expect(await snapshot(s)).toEqual(before);
  const started = await sessionCommands.execute(headers, {
    subjectId,
    action: 'start',
    expectedVersion: 0,
    expectedGeneration: 0,
    claimGroupId: s.group,
    idempotencyKey: randomUUID(),
  });
  const active = started.current.responsibility;
  if (active?.state !== 'active' || active.owner_user_id !== s.actor.actorId)
    throw new Error('Missing explicitly started own session');
  const afterStart = await snapshot(s);
  expect(afterStart.map((row) => row.name)).not.toContain('messages');
  expect(afterStart.map((row) => row.name)).not.toContain('outgoing_outbox');
  const queued = await sends.execute(headers, {
    ...command,
    sessionId: active.session_id,
    expectedVersion: started.current.subject_version,
    expectedAssignmentVersion: started.current.assignment_version,
    dialogGeneration: started.current.dialog_generation,
  });
  expect(queued.status).toBe('queued');
  const afterSend = await snapshot(s);
  expect(afterSend.filter((row) => row.name === 'messages')).toHaveLength(1);
  expect(afterSend.filter((row) => row.name === 'send_attempts')).toHaveLength(1);
  expect(afterSend.filter((row) => row.name === 'outgoing_outbox')).toHaveLength(1);
  expect(nativeCalls(s)).toHaveLength(1);
});

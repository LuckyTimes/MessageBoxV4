import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { AccessFacade, SendEligibilityFacade } from '#modules/access';
import { ConnectionFacade } from '#modules/connections';
import { LocalAuthenticationFacade } from '#modules/identity';
import { SessionStateReader } from '#modules/messaging';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { AppModule } from '../../src/app.module.js';
import { ResolveConversationUseCase } from '../../src/modules/messaging/application/conversation-resolve.js';
import {
  CurrentConversationResolveChannel,
  PostgresConversationResolveStore,
} from '../../src/modules/messaging/infrastructure/conversation-resolve-adapter.js';
import type {
  ConversationResolveLookup as Lookup,
  ConversationResolveProvider,
} from '../../src/modules/messaging/domain/conversation-resolve.js';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';

import {
  saveResolveDialog,
  seedResolve,
  snapshotResolve,
  type ResolveScenario as Scenario,
} from '../fixtures/conversation-resolve.js';

const phone = { kind: 'phone', value: '+12025550101' } as const;
const username = { kind: 'username', value: 'FixtureUser' } as const;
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
function observed({ account, runtimeEpoch }: Lookup, identity: object = tg) {
  return { account, runtimeEpoch, kind: 'direct', status: 'found', identity };
}
const jidPair = { pn, lid, pnForLid: pn, lidForPn: lid };
const association = ({ account, runtimeEpoch }: Lookup) => ({ account, runtimeEpoch, ...jidPair });
let openedFixture: ProviderAccountsFixture | undefined;
let app: Awaited<ReturnType<typeof NestFactory.createApplicationContext>> | undefined;
let auth: LocalAuthenticationFacade;
let runner: TransactionRunner;
let channel: CurrentConversationResolveChannel;
let store: PostgresConversationResolveStore;
function fixture(): ProviderAccountsFixture {
  if (!openedFixture) throw new Error('Missing fixture');
  return openedFixture;
}
const db = () => fixture().access.database.admin;

beforeAll(async () => {
  openedFixture = await openProviderAccountsFixture();
  vi.stubEnv('DATABASE_URL', fixture().access.database.runtimeUrl);
  app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  auth = app.get(LocalAuthenticationFacade);
  runner = app.get(TransactionRunner);
  channel = new CurrentConversationResolveChannel(
    app.get(AccessFacade),
    app.get(SendEligibilityFacade),
    app.get(ConnectionFacade),
    auth,
  );
  store = new PostgresConversationResolveStore(
    runner,
    app.get<TenantDatabase>(DATABASE),
    app.get(SessionStateReader),
  );
}, 30000);

afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await openedFixture?.close();
    vi.unstubAllEnvs();
  }
}, 30000);

const seed = (kind?: Lookup['account']['provider']) => seedResolve(fixture(), kind);
const snapshot = (s: Scenario) => snapshotResolve(fixture(), s);

const saveDialog = (s: Scenario, peer: string, options: object = {}) =>
  saveResolveDialog(fixture(), s, peer, options);

function provider(lookup: (input: Lookup) => unknown = observed) {
  const ready = { readiness: 'ready', resolve: true, startConversation: true } as const;
  const capabilities: ConversationResolveProvider['capabilities'] = (account, addressKind) => ({
    ...ready,
    account,
    addressKind,
    runtimeEpoch: 'fixture-1',
  });
  const observe = vi.fn((input: Lookup) => Promise.resolve(lookup(input)));
  return { capabilities, lookup: observe };
}

async function resolve(
  s: Scenario,
  p: ConversationResolveProvider,
  address: Lookup['address'] = phone,
) {
  const proof = await auth.verifyCookie(s.actor.cookie);
  const command = { accountId: s.accountId, address };
  const useCase = new ResolveConversationUseCase(runner, channel, p, store);
  return useCase.execute(proof, command, new AbortController().signal);
}

it('returns the same IDs for sequential Telegram phone and username lookups without DML', async () => {
  const s = await seed(),
    p = provider();
  const target = await saveDialog(s, tg.peerId, { group: s.group });
  const expected = { status: 'resolved', ...target };
  const before = await snapshot(s);
  await expect(resolve(s, p)).resolves.toEqual(expected);
  await expect(resolve(s, p, username)).resolves.toEqual(expected);
  expect(p.lookup.mock.calls.map(([input]) => input.address)).toEqual([phone, username]);
  expect(await snapshot(s)).toEqual(before);
});

it.each([max, { ...wa, jid: pn }, wa])('resolves the stored target (%#)', async (identity) => {
  const s = await seed(identity.provider);
  const peer = 'peerId' in identity ? identity.peerId : identity.jid;
  const external = 'chatId' in identity ? identity.chatId : peer;
  const target = await saveDialog(s, peer, { external });
  const p = provider((input) =>
    observed(input, identity === wa ? { ...wa, association: association(input) } : identity),
  );
  const before = await snapshot(s);
  await expect(resolve(s, p)).resolves.toEqual({ status: 'resolved', ...target });
  expect(await snapshot(s)).toEqual(before);
});

it('never resolves the same key on a different account or tenant', async () => {
  const s = await seed(),
    other = await seed(),
    p = provider();
  const account = randomUUID();
  const sql = `INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation)
    VALUES($1,$2,'telegram','Other',true,false,1,0)`;
  await db().query(sql, [account, s.actor.tenantId]);
  const adjacent = await saveDialog(s, tg.peerId, { account });
  const foreign = await saveDialog(other, tg.peerId);
  const foreignBefore = await snapshot(other);
  const own = await resolve(s, p);
  expect(own).toMatchObject({ status: 'resolved' });
  expect(own).not.toMatchObject(adjacent);
  expect(own).not.toMatchObject(foreign);
  await expect(resolve({ ...s, accountId: other.accountId }, p)).resolves.toEqual(denied);
  expect(await snapshot(other)).toEqual(foreignBefore);
  expect(p.lookup).toHaveBeenCalledTimes(1);
});

it('denies a current and historical ACL mismatch despite channel access', async () => {
  const s = await seed(),
    p = provider(),
    group = randomUUID();
  const target = await saveDialog(s, tg.peerId, { group });
  await db().query(
    `WITH g AS (INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Hidden group'))
     INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,
       occurred_at,external_id,direction,source,author,sender,content,text,status)
     VALUES(gen_random_uuid(),$2,$3,$4,$5,$1,now(),'fixture:1','inbound','history',
       '{"kind":"external"}',NULL,'{}','Hidden history',NULL)`,
    [group, s.actor.tenantId, target.subjectId, target.conversationId, s.accountId],
  );
  await expect(resolve(s, p)).resolves.toEqual(denied);
  expect(p.lookup).toHaveBeenCalledTimes(1);
  const assign = 'UPDATE messaging.subjects SET current_group_id=$1 WHERE id=$2';
  await db().query(assign, [s.group, target.subjectId]);
  const before = await snapshot(s);
  await expect(resolve(s, p)).resolves.toEqual({ status: 'resolved', ...target });
  expect(await snapshot(s)).toEqual(before);
});

it.each(['group', 'unknown'])('denies persisted and observed %s identity', async (kind) => {
  const s = await seed();
  await saveDialog(s, tg.peerId, { kind });
  await expect(resolve(s, provider())).resolves.toEqual(denied);
  await saveDialog(s, '123');
  const p = provider((input) => ({ ...observed(input, { ...tg, peerId: '123' }), kind }));
  await expect(resolve(s, p)).resolves.toEqual(denied);
});

it.each([
  { ...max, peerId: '12' },
  { ...max, chatId: max.peerId },
])('denies mismatched MAX keys (%#)', async (identity) => {
  const s = await seed('max');
  await saveDialog(s, max.peerId, { external: max.chatId });
  const p = provider((input) => observed(input, identity));
  await expect(resolve(s, p)).resolves.toEqual(denied);
});

it.each(['missing', 'one-way', 'foreign', 'alias'] as const)(
  'denies %s WhatsApp proof',
  async (kind) => {
    const s = await seed('whatsapp');
    await saveDialog(s, lid);
    const p = provider((input) => {
      const proof = association(input);
      const foreign = { ...input.account, accountId: randomUUID() };
      const variants = {
        missing: wa,
        'one-way': { ...wa, association: { ...proof, lidForPn: '55@lid' } },
        foreign: { ...wa, association: { ...proof, account: foreign } },
        alias: { ...wa, jid: pn, association: proof },
      };
      return observed(input, variants[kind]);
    });
    await expect(resolve(s, p)).resolves.toEqual(denied);
  },
);

it('requires the current observation epoch even when canonical IDs match', async () => {
  const s = await seed();
  await saveDialog(s, tg.peerId);
  const stale = provider((input) => ({ ...observed(input), runtimeEpoch: 'old' }));
  await expect(resolve(s, stale)).resolves.toEqual(denied);
});

it.each(['revoked session', 'disabled account', 'revoked group ACL'] as const)(
  'rejects an exact found reply after %s during lookup',
  async (variant) => {
    const s = await seed();
    await saveDialog(s, tg.peerId);
    const controller = await fixture().controller(s.actor);
    const p = provider(async (input) => {
      const disable = { kind: 'set_enabled', enabled: false, expectedVersion: 1 } as const;
      const sql = `WITH revoke AS (DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2)
        UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1`;
      if (variant === 'revoked session') await fixture().revoke(controller);
      else if (variant === 'disabled account')
        await fixture().change(controller, s.accountId, disable);
      else
        await fixture().access.run(controller, 'exclusive', () =>
          db().query(sql, [s.actor.tenantId, s.actor.actorId]),
        );
      return observed(input);
    });
    const pending = resolve(s, p);
    if (variant === 'revoked session')
      await expect(pending).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
    else await expect(pending).resolves.toEqual(denied);
  },
);

it('withholds a candidate whose subject version changes before acquiring T30', async () => {
  const s = await seed(),
    p = provider();
  const { subjectId } = await saveDialog(s, tg.peerId);
  const writer = fixture().access.services;
  const proof = await writer.authentication.verifyCookie(s.actor.cookie);
  const find = store.find.bind(store);
  const discovery = vi.spyOn(store, 'find').mockImplementationOnce(async (...args) => {
    const row = await find(...args);
    const [{ locks, tenantId }] = args;
    const mode = 'exclusive';
    const namespace = 'messaging-subject';
    const lock = { rank: 30, namespace, tenantId, resourceId: subjectId, mode } as const;
    const request = {
      admission: proof,
      operationId: 'fixture:change-version',
      locks: [...locks, lock],
    };
    const update = 'UPDATE messaging.subjects SET version=version+1 WHERE id=$1';
    await writer.runner.run(request, () => db().query(update, [subjectId]));
    return row;
  });
  await expect(resolve(s, p)).resolves.toEqual(denied);
  expect(discovery).toHaveBeenCalledTimes(2);
  await expect(resolve(s, p)).resolves.toMatchObject({ status: 'resolved', subjectId });
});

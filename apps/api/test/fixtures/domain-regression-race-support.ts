import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { beforeAll, expect } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { z } from 'zod';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';
import { HistorySeed, type HistorySubject } from './history-seed.js';
import type { Tenant, TenantIsolationCorpus } from './tenant-isolation-corpus.js';
import { historyItems, http, read, type Actor } from './tenant-isolation-fixture.js';
import type { PolicyScenario } from './user-group-policy.js';

export type Command = (tag?: string) => Promise<Response>;
export const command =
  (actor: Actor, path: string, body: unknown): Command =>
  (tag) =>
    http('POST', path, { ...actor.headers, ...(tag ? { 'x-mb4-fixture-probe': tag } : {}) }, body);
export const response = <T>(
  request: Response | Promise<Response>,
  schema: { parse(body: unknown): T },
): Promise<T> => read(Promise.resolve(request), 200, schema);
export async function denied(
  request: Response | Promise<Response>,
  status: number,
  code: string,
): Promise<{ status: number; error: MessageBoxApiError['error'] }> {
  const received = await request;
  const payload: unknown = await received.json();
  const { error } = MessageBoxApiError.parse(payload);
  expect([received.status, error.code]).toEqual([status, code]);
  if (status === 404) expect(payload).not.toHaveProperty('error.details');
  return { status, error };
}
export function trace(facts: object): void {
  process.stdout.write(
    'MB4043_CASE ' + JSON.stringify({ test: expect.getState().currentTestName, ...facts }) + '\n',
  );
}

async function observed<T>(
  value: () => Promise<T | undefined>,
  description: string,
  millis: number,
) {
  const deadline = performance.now() + millis;
  while (performance.now() < deadline) {
    const result = await value();
    if (result !== undefined) return result;
  }
  throw new Error('Missing PostgreSQL barrier observation: ' + description);
}
const tryLock = z.object({
  backend: z.int(),
  first: z.int(),
  second: z.int(),
  acquired: z.literal(false),
});
async function witness(database: DatabaseFixture, tag: string, holder: number) {
  const contents = await readFile('.cache/race-trace/' + tag, 'utf8').catch(() => '');
  for (const line of contents.split('\n').filter(Boolean)) {
    const attempt = tryLock.safeParse(JSON.parse(line));
    if (!attempt.success || attempt.data.backend === holder) continue;
    const { first, second } = attempt.data;
    const { rows } = await database.admin.query<{ pid: number; mode: string }>(
      'SELECT pid,mode FROM pg_locks WHERE pid=$1 AND locktype=$2 AND classid=$3::oid AND objid=$4::oid AND objsubid=2 AND granted',
      [holder, 'advisory', first >>> 0, second >>> 0],
    );
    if (rows.length) return { holder: rows[0], attempt: attempt.data, rank: first >> 16 };
  }
  return undefined;
}

async function race(database: DatabaseFixture, tag: string, first: Command, second: Command) {
  const lock = await openDatabaseFixture('generated');
  const pending: Promise<Response>[] = [];
  try {
    await lock.admin.query('BEGIN');
    await lock.admin.query('SELECT pg_advisory_xact_lock(43,43)');
    const {
      rows: [gate],
    } = await lock.admin.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    const leader = first(tag + '-first');
    pending.push(leader);
    const holder = await observed(
      async () => {
        const { rows } = await database.admin.query<{ pid: number }>(
          'SELECT pid FROM pg_locks WHERE locktype=$1 AND classid=43 AND objid=43 AND NOT granted AND $2=ANY(pg_blocking_pids(pid))',
          ['advisory', gate?.pid],
        );
        return rows[0]?.pid;
      },
      'first COMMIT waiting on injected lock 43/43',
      4_000,
    );
    const follower = second(tag + '-second');
    pending.push(follower);
    const contention = await observed(
      () => witness(database, tag + '-second', holder),
      'second denied on exact application key',
      900,
    );
    trace({
      tag,
      barrier: { gate, waitingCommit: holder, ...contention },
      phase: 'before release',
    });
    await lock.admin.query('COMMIT');
    return await Promise.all([leader, follower]);
  } finally {
    await lock.close();
    await Promise.allSettled(pending);
  }
}

export function seedInput(tenant: Tenant): PolicyScenario {
  return {
    ...tenant.manager,
    actorId: tenant.manager.userId,
    targetId: tenant.owner.userId,
    cookie: '',
    csrf: '',
    groupIds: [tenant.current.id, tenant.historical.id],
    accountIds: [tenant.account.id],
  };
}

async function state(database: DatabaseFixture, tenant: Tenant, id: string) {
  const {
    rows: [row],
  } = await database.admin.query<{
    subject: unknown;
    sessions: unknown[];
    messages: unknown[];
    commands: unknown[];
    outbox: unknown[];
    reads: unknown[];
  }>(
    'SELECT (SELECT to_jsonb(s) FROM messaging.subjects s WHERE s.tenant_id=$1 AND s.id=$2) AS subject,' +
      ' ARRAY(SELECT to_jsonb(r) FROM messaging.responsibilities r WHERE r.tenant_id=$1 AND r.subject_id=$2 ORDER BY r.id) AS sessions,' +
      " ARRAY(SELECT to_jsonb(m) - 'subject_id' - 'updated_at' FROM messaging.messages m WHERE m.tenant_id=$1 AND m.subject_id=$2 ORDER BY m.id) AS messages," +
      ' ARRAY(SELECT to_jsonb(c) FROM messaging.dialog_commands c WHERE c.tenant_id=$1 AND c.subject_id=$2 ORDER BY c.actor_user_id,c.client_key) AS commands,' +
      ' ARRAY(SELECT to_jsonb(o) FROM messaging.outgoing_outbox o WHERE o.tenant_id=$1 AND o.subject_id=$2 ORDER BY o.id) AS outbox,' +
      ' ARRAY(SELECT to_jsonb(r) FROM messaging.message_reads r JOIN messaging.messages m ON m.tenant_id=r.tenant_id AND m.id=r.message_id WHERE m.tenant_id=$1 AND m.subject_id=$2 ORDER BY r.id) AS reads',
    [tenant.tenantId, id],
  );
  if (!row) throw new Error('Missing fixture projection');
  return row;
}

async function installCommitBarrier(database: DatabaseFixture): Promise<void> {
  await database.admin.query(
    'CREATE FUNCTION public.mb4043_before_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_advisory_xact_lock(43,43); RETURN NEW; END $$',
  );
  for (const table of ['dialog_commands', 'message_reads']) {
    await database.admin.query(
      'CREATE CONSTRAINT TRIGGER mb4043_commit AFTER INSERT ON messaging.' +
        table +
        ' DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.mb4043_before_commit()',
    );
  }
}

export type RaceState = Awaited<ReturnType<typeof state>>;

export type RaceFixture = Readonly<{
  corpus: TenantIsolationCorpus;
  seed: HistorySeed;
  race: (tag: string, first: Command, second: Command) => ReturnType<typeof race>;
  state: (tenant: Tenant, id: string) => ReturnType<typeof state>;
}>;

export type RaceCorpus = Readonly<{ corpus: TenantIsolationCorpus; database: DatabaseFixture }>;

export function registerRaceFixture(useCorpus: () => RaceCorpus): () => RaceFixture {
  let fixture: RaceFixture;
  beforeAll(async () => {
    const { corpus, database } = useCorpus();
    await installCommitBarrier(database);
    fixture = {
      corpus,
      seed: new HistorySeed(database.admin),
      race: (tag, first, second) => race(database, tag, first, second),
      state: (tenant, id) => state(database, tenant, id),
    };
  }, 40_000);
  return () => fixture;
}

export function binding(
  seed: HistorySeed,
  t: Tenant,
  source: HistorySubject,
  target: 'new' | HistorySubject,
): Command {
  const route = seed.route(source);
  const payload = {
    source_subject_id: source.id,
    account_id: route.accountId,
    idempotency_key: randomUUID(),
    expected_source_version: 0,
    expected_source_assignment_version: 0,
    expected_source_generation: 7,
    target:
      target === 'new'
        ? { kind: 'new', display_name: 'Synthetic winner', phones: [] }
        : {
            kind: 'existing',
            contact_id: target.id,
            expected_version: 0,
            expected_assignment_version: 0,
            expected_generation: 7,
          },
  };
  return command(t.owner, 'conversations/' + route.id + '/bind', payload);
}
export function verifyClaimState(before: RaceState, after: RaceState, winner: Actor): void {
  expect(after.sessions).toHaveLength(2);
  expect(after.sessions).toEqual(
    expect.arrayContaining([
      ...before.sessions,
      expect.objectContaining({ owner_user_id: winner.userId, ended_at: null }),
    ]),
  );
  expect(after.commands).toHaveLength(1);
  expect(after.messages).toEqual(before.messages);
  expect(after.outbox).toEqual([]);
}

export async function verifyClaimHistory(
  t: Tenant,
  subject: HistorySubject,
  message: string,
): Promise<{
  currentHistory: Awaited<ReturnType<typeof historyItems>>;
  ownerHistory: Awaited<ReturnType<typeof historyItems>>;
}> {
  const currentHistory = await historyItems(t.manager.headers, subject.id);
  const ownerHistory = await historyItems(t.owner.headers, subject.id);
  expect(currentHistory.map(({ id }) => id)).not.toContain(message);
  expect(ownerHistory.map(({ id }) => id)).toContain(message);
  return { currentHistory, ownerHistory };
}

export function verifyTransferState(
  t: Tenant,
  rows: { before: RaceState; after: RaceState },
  session: string,
  reverse: boolean,
): void {
  const { before, after } = rows;
  expect(after.messages).toEqual(before.messages);
  expect(after.sessions).toEqual([
    expect.objectContaining({
      id: session,
      group_id: t.current.id,
      owner_user_id: t.manager.userId,
      close_reason: 'transfer',
    }),
  ]);
  expect(after.reads).toHaveLength(reverse ? 0 : 1);
  expect(after.outbox).toEqual([]);
}

export async function seedClaimHistory(
  seed: HistorySeed,
  t: Tenant,
  subject: HistorySubject,
): Promise<string> {
  const author = { kind: 'user', user_id: t.manager.userId, display_name: 'Original author' };
  const input = seedInput(t);
  const old = await seed.session(input, subject, { groupId: t.historical.id });
  return seed.message(input, subject, {
    direction: 'outbound',
    author,
    sessionId: old,
    historyGroupId: t.historical.id,
  });
}

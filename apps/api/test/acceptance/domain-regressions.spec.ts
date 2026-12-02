import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MessageBoxContactDetailsResponse,
  MessageBoxDialogListResponse,
  MessageBoxGroupResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxSessionCommandResponse,
  MessageBoxUserGroupPolicyResponse,
} from '@app/contracts';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';
import { seedInput, trace as record } from '../fixtures/domain-regression-race-support.js';
import { registerDomainRegressionRaces } from '../fixtures/domain-regression-races.js';
import { HistorySeed } from '../fixtures/history-seed.js';
import { sessionCommand } from '../fixtures/session-race-support.js';
import { openCorpus, type Tenant } from '../fixtures/tenant-isolation-corpus.js';
import {
  createStaff,
  error,
  expectErrorCode,
  history,
  historyItems,
  http,
  login,
  read,
  subjectPath,
  type Actor,
  type RequestHeaders,
} from '../fixtures/tenant-isolation-fixture.js';

let corpus: Awaited<ReturnType<typeof openCorpus>>;
let database: DatabaseFixture;
const cleanup: (() => Promise<void>)[] = [];
beforeAll(async () => {
  const opened = await openCorpus();
  corpus = opened;
  cleanup.push(() => opened.close());
  const fixture = await openDatabaseFixture('generated');
  database = fixture;
  cleanup.push(fixture.close);
}, 40_000);
afterAll(async () => {
  await Promise.all(cleanup.map((close) => close()));
});

const query = (values: Record<string, string>) => '?' + new URLSearchParams(values).toString();
const list = (headers: RequestHeaders, params: Record<string, string> = {}) =>
  read(http('GET', 'subjects' + query(params), headers), 200, MessageBoxDialogListResponse);
const detailPath = (id: string) => 'contacts/' + id;
const historyPath = (id: string) => subjectPath(id, 'history');
const groupPolicy = MessageBoxUserGroupPolicyResponse;
const commandResponse = MessageBoxSessionCommandResponse;
const expired = (headers: RequestHeaders, params: Record<string, string>) =>
  expectErrorCode(http('GET', 'subjects' + query(params), headers), 409, 'CURSOR_EXPIRED');

async function staff(tenant: Tenant, groups: string[]): Promise<Actor> {
  return login((await createStaff(tenant.owner, 'manager', groups)).input);
}

async function changeGroups(tenant: Tenant, actor: Actor, groupIds: string[]) {
  const prefix = 'memberships/' + actor.userId;
  const { headers } = tenant.owner;
  const control = await read(http('GET', prefix + '/group-policy', headers), 200, groupPolicy);
  const patch = {
    expectedIdentityConfigVersion: control.identityConfigVersion,
    expectedAccessConfigVersion: control.accessConfigVersion,
    groupIds,
  };
  return read(http('PUT', prefix + '/groups', headers, patch), 200, groupPolicy);
}

async function allowedReads(tenant: Tenant, actor: Actor, wider: boolean) {
  const { current, subject, outside, session, manager, visible, hidden } = tenant;
  const { headers } = actor;
  const inbox = await list(headers);
  const detail = await read(
    http('GET', detailPath(subject.id), headers),
    200,
    MessageBoxContactDetailsResponse,
  );
  const timeline = await historyItems(headers, subject.id);
  expect(inbox.items.map(({ id }) => id).sort()).toEqual(
    (wider ? [subject.id, outside.id] : [subject.id]).sort(),
  );
  expect([detail.id, detail.current_group_id]).toEqual([subject.id, current.id]);
  expect([detail.subject_version, detail.assignment_version, detail.dialog_generation]).toEqual([
    0, 0, 7,
  ]);
  expect(detail.responsibility).toMatchObject({
    session_id: session,
    owner_user_id: manager.userId,
  });
  expect(timeline.map(({ id }) => id).sort()).toEqual(
    [visible, session + ':start', ...(wider ? [hidden] : [])].sort(),
  );
  return { inbox: inbox.items, detail, history: timeline };
}

const directions = [
  ['A', 'B'],
  ['B', 'A'],
] as const;
it.each(directions)(
  'DR-01 %s projects current and historical grants and hides tenant %s',
  async (local, foreign) => {
    const tenant = corpus.tenants[local],
      other = corpus.tenants[foreign];
    const both = await staff(tenant, [tenant.current.id, tenant.historical.id]);
    const previous = await staff(tenant, [tenant.historical.id]);
    const none = await staff(tenant, []);
    await corpus.unchanged(async () => {
      for (const [label, actor, wider] of [
        ['manager/current', tenant.manager, false],
        ['supervisor/current', tenant.supervisor, false],
        ['tenant_admin', tenant.tenantAdmin, true],
        ['owner', tenant.owner, true],
        ['manager/both', both, true],
      ] as const) {
        const reads = await allowedReads(tenant, actor, wider);
        record({ tenant: local, actor: label, ...reads });
      }
      for (const [label, actor, ids] of [
        ['manager/historical', previous, [tenant.outside.id]],
        ['manager/no-groups', none, []],
      ] as const) {
        const inbox = await list(actor.headers);
        expect(inbox.items.map(({ id }) => id)).toEqual(ids);
        const detail = await error(http('GET', detailPath(tenant.subject.id), actor.headers), 404);
        expect(detail.code).toBe('RESOURCE_UNAVAILABLE');
        expect(
          await error(http('GET', historyPath(tenant.subject.id), actor.headers), 404),
        ).toEqual(detail);
        record({ tenant: local, actor: label, inbox: inbox.items, denied: detail, status: 404 });
      }
      const id = other.subject.id,
        { headers } = tenant.tenantAdmin;
      for (const path of [
        detailPath(id),
        historyPath(id),
        subjectPath(id, 'session'),
        subjectPath(id, 'transfer-state'),
      ]) {
        const denied = await error(http('GET', path, headers), 404);
        expect(denied.code).toBe('RESOURCE_UNAVAILABLE');
        expect(denied).toEqual(
          await error(http('GET', path.replace(id, randomUUID()), headers), 404),
        );
        record({ tenant: local, path, denied: { status: 404, ...denied } });
      }
    });
  },
  40_000,
);

async function seedOrder(seed: HistorySeed, tenant: Tenant) {
  const input = seedInput(tenant);
  const contender = await seed.subject(input);
  const filler = [];
  for (let index = 0; index < 49; index += 1)
    filler.push(await seed.subject(input, { accountIds: [] }));
  await seed.message(input, contender, {
    text: 'Newer visible control',
    occurredAt: '2026-11-10T12:00:00Z',
  });
  const latest = await seed.message(input, tenant.subject, {
    sessionId: tenant.session,
    text: 'Visible original',
    occurredAt: '2026-11-10T00:00:00Z',
  });
  return { order: [contender.id, tenant.subject.id, ...filler.map(({ id }) => id).sort()], latest };
}

function version(cursor: string | null) {
  return cursor?.split('.').slice(0, 2).join('.') ?? null;
}

async function verifyCursorRevision(
  tenant: Tenant,
  cursor: string,
  old: Awaited<ReturnType<typeof history>>,
) {
  const { manager, owner, current } = tenant;
  const request = http('POST', 'groups', owner.headers, { name: 'Revision control' });
  const { id } = await read(request, 201, MessageBoxGroupResponse);
  await changeGroups(tenant, manager, [current.id, id]);
  await corpus.unchanged(async () => {
    const next = await history(manager.headers, tenant.subject.id);
    expect(next.access_revision).toBeGreaterThan(old.access_revision);
    expect(next.items).toEqual(old.items);
    await expired(manager.headers, { cursor });
    const cursorRevisions = [old.access_revision, next.access_revision];
    record({ cursorRevisions, code: 'CURSOR_EXPIRED' });
  });
}

it('DR-05 keeps both pages stable after a newer hidden message and closed historical session', async () => {
  const { A, B } = corpus.tenants,
    { headers } = A.manager;
  const seed = new HistorySeed(database.admin),
    input = seedInput(A),
    subject = A.subject.id;
  const { order, latest } = await seedOrder(seed, A);
  const before = await list(headers);
  const cursor = before.next_cursor;
  if (!cursor) throw new Error('Missing continuation for 51 subjects');
  const second = await list(headers, { cursor });
  const old = await history(headers, subject);
  expect(old.items.at(-1)?.id).toBe(latest);
  const closed = await seed.session(input, A.subject, { groupId: A.historical.id });
  const hidden = await seed.message(input, A.subject, {
    sessionId: closed,
    historyGroupId: A.historical.id,
    occurredAt: '2026-11-11T00:00:00Z',
    text: 'Private historical sentinel',
  });
  await corpus.unchanged(async () => {
    const after = await list(headers),
      next = await list(headers, { cursor });
    const now = await history(headers, subject);
    const found = await list(headers, { q: 'visible original' });
    const missed = await list(headers, { q: 'private historical sentinel' });
    expect([after.items, next.items]).toEqual([before.items, second.items]);
    expect([after.items.length, next.items.length, next.next_cursor]).toEqual([50, 1, null]);
    expect([...after.items, ...next.items].map(({ id }) => id)).toEqual(order);
    const preview = after.items[1];
    expect(preview?.preview?.text).toBe('Visible original');
    expect([preview?.unassigned_count, preview?.unread_count]).toEqual([0, 2]);
    expect([found.items, missed.items]).toEqual([[after.items[1]], []]);
    expect(now.items).toEqual(old.items);
    expect(JSON.stringify(now.items)).not.toContain(closed);
    expect((await history(A.tenantAdmin.headers, subject)).items.map(({ id }) => id)).toEqual(
      expect.arrayContaining([hidden, closed + ':start', closed + ':end']),
    );
    expect([version(cursor), version(old.newer_cursor)]).toEqual(['lc1.dialogs', 'hc1.history']);
    await expired(B.manager.headers, { cursor });
    await expired(A.supervisor.headers, { cursor });
    await expired(headers, { cursor, q: 'visible original' });
    const search = [found.items, missed.items],
      cursorVersions = [version(cursor), version(old.newer_cursor)];
    const observed = { order, preview, search, hidden, closed };
    record({ ...observed, history: now.items, cursorVersions, pageSizes: [50, 1] });
  });
  await verifyCursorRevision(A, cursor, old);
}, 35_000);

it('DR-06 replays the mounted command and refuses disclosure after group revoke', async () => {
  const { A } = corpus.tenants,
    actor = await staff(A, [A.current.id]);
  const subject = await corpus.freshSubject(A, 'conversation');
  const body = sessionCommand({ idempotency_key: 'a'.repeat(8) });
  const command = (id: string, input = body) =>
    http('POST', subjectPath(id, 'session-commands'), actor.headers, input);
  const initial = await read(command(subject.id), 200, commandResponse);
  expect(initial.outcome).toEqual({ subject_id: subject.id, version: 1 });
  expect(initial.current.responsibility).toMatchObject({ owner_user_id: actor.userId });
  await corpus.unchanged(async () => {
    expect(await read(command(subject.id), 200, commandResponse)).toEqual(initial);
    for (const edit of [{ expected_version: 1 }, { action: 'takeover' }]) {
      await expectErrorCode(command(subject.id, { ...body, ...edit }), 409, 'IDEMPOTENCY_CONFLICT');
    }
    for (const bytes of [7, 129]) {
      const input = { ...body, idempotency_key: 'a'.repeat(bytes) };
      await expectErrorCode(command(subject.id, input), 400, 'VALIDATION_FAILED');
    }
    const { rows } = await database.admin.query<{ commands: number; active: number }>(
      'SELECT (SELECT count(*)::int FROM messaging.dialog_commands WHERE tenant_id=$1 AND subject_id=$2 AND actor_user_id=$3) AS commands, (SELECT count(*)::int FROM messaging.responsibilities WHERE tenant_id=$1 AND subject_id=$2 AND ended_at IS NULL) AS active',
      [A.tenantId, subject.id, actor.userId],
    );
    expect(rows).toEqual([{ commands: 1, active: 1 }]);
    record({ initial, replay: 200, ledger: rows[0], conflict: 'IDEMPOTENCY_CONFLICT' });
  });
  const other = await corpus.freshSubject(A, 'conversation');
  const upper = sessionCommand({ idempotency_key: 'b'.repeat(128) });
  await read(command(other.id, upper), 200, commandResponse);
  await changeGroups(A, actor, []);
  await corpus.unchanged(async () => {
    const lookup = http('GET', 'auth/session', actor.headers);
    const auth = await read(lookup, 200, MessageBoxLocalSessionResponse);
    expect(auth.state).toBe('authenticated');
    const denied = await error(command(subject.id), 404);
    expect(denied.code).toBe('RESOURCE_UNAVAILABLE');
    record({ denied: { status: 404, ...denied }, authenticated: true, acceptedKeyBytes: [8, 128] });
  });
}, 20_000);

registerDomainRegressionRaces(() => ({ corpus, database }));

import { authorityNegative } from '../fixtures/message-reads-http-support.js';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { MessageBoxHistoryResponse, MessageBoxSessionCommandResponse } from '@app/contracts';
import {
  openMessageReadsFixture,
  type MessageReadsFixture,
  type ReadCase,
} from '../fixtures/message-reads-fixture.js';
let f: MessageReadsFixture, c: ReadCase;
beforeAll(async () => {
  f = await openMessageReadsFixture();
});
beforeAll(async () => {
  await f.prepare();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginViewer();
});
beforeEach(async () => {
  c = await f.case();
});
afterEach(async () => {
  f.release();
  await f.restoreAccounts();
});
afterAll(async () => {
  await f.close();
});
it('H01 actual owner accepts exact IDs in request order and writes one atomic intent/audit', async () => {
  const next = await f.message(c);
  await f.http.ok(await f.post(c, f.body(c, [next, c.message])), [next, c.message], 0);
  expect(await f.http.effects(c)).toEqual({ receipts: 2, intents: 1, audits: 1 });
});
it('H02 accepts exactly100 and leaves no extra receipt', async () => {
  const ids = [c.message];
  for (let index = 1; index < 100; index++) ids.push(await f.message(c));
  await f.http.ok(await f.post(c, f.body(c, ids)), ids, 0);
  expect((await f.http.effects(c)).receipts).toBe(100);
});
it.each([
  { label: 'H03 empty', ids: () => [] },
  { label: 'H04 101', ids: () => Array.from({ length: 101 }, () => randomUUID()) },
  { label: 'H05 duplicate', ids: () => [c.message, c.message] },
  { label: 'H06 casevariant duplicate', ids: () => [c.message, c.message.toUpperCase()] },
  { label: 'H07 badUUID', ids: () => ['not-a-uuid'] },
  { label: 'H08 wrongtype', ids: () => [7] },
])('$label batch denies422 with zeroeffects', async ({ ids }) => {
  await f.http.deny(
    await f.post(c, { ...f.body(c), message_ids: ids() }),
    422,
    'INVALID_READ_REQUEST',
  );
  await f.http.unchanged(c);
});
it('H09 extra field rejects strict shape', async () => {
  await f.http.deny(await f.post(c, { ...f.body(c), read_all: true }), 422, 'INVALID_READ_REQUEST');
  await f.http.unchanged(c);
});
it.each([
  {
    label: 'H10 hidden',
    input: () => ({ sessionId: null, historyGroupId: f.seedState.group(f.owner, 1) }),
  },
  { label: 'H11 outbound', input: () => ({ direction: 'outbound' as const }) },
])('$label mixedbatch is atomic', async ({ input }) => {
  const bad = await f.message(c, input());
  await f.http.deny(await f.post(c, f.body(c, [c.message, bad])), 404, 'RESOURCE_UNAVAILABLE');
  await f.http.unchanged(c);
});
it('H13 accessible outsideactive omitted preserving request order', async () => {
  const old = await f.message(c, { sessionId: null, source: 'history' }),
    next = await f.message(c);
  await f.http.ok(await f.post(c, f.body(c, [old, next, c.message])), [next, c.message], 0);
  expect((await f.http.effects(c)).receipts).toBe(2);
});
it('H14 empty eligible subset has no audit or invalidation and retains unread', async () => {
  const old = await f.message(c, { sessionId: null, source: 'history' });
  await f.http.ok(await f.post(c, f.body(c, [old])), [], 1);
  await f.http.unchanged(c);
});
it('H15 message before actual account cutoff denies whole batch', async () => {
  const old = await f.message(c, { occurredAt: '2026-11-08T23:59:59.999999+00:00' });
  await f.http.deny(await f.post(c, f.body(c, [c.message, old])), 404, 'RESOURCE_UNAVAILABLE');
  await f.http.unchanged(c);
});
it('H16 archived subject denies with no receipts', async () => {
  await f.access.database.admin.query(
    'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1 AND id=$2',
    [f.owner.tenantId, c.subject.id],
  );
  await f.http.deny(await f.post(c), 404, 'RESOURCE_UNAVAILABLE');
  await f.http.unchanged(c);
});
it('H17 inclusive cutoff and late old exactsession IDs remain eligible', async () => {
  const late = await f.message(c, { occurredAt: '2026-11-09T00:00:00.000000+00:00' });
  await f.http.ok(await f.post(c, f.body(c, [late])), [late], 1);
});
it('H18 tenantadmin viewer is not responsibility owner', async () => {
  await f.http.deny(await f.post(c, f.body(c), f.viewer), 409, 'OWNERSHIP_CHANGED');
  await f.http.unchanged(c);
});
it.each([
  {
    label: 'H19 generation',
    change: () => ({ dialog_generation: c.subject.generation + 1 }),
    code: 'GENERATION_CONFLICT',
  },
  {
    label: 'H20 assignment',
    change: () => ({ expected_assignment_version: 1 }),
    code: 'ASSIGNMENT_CONFLICT',
  },
  { label: 'H21 session', change: () => ({ session_id: randomUUID() }), code: 'OWNERSHIP_CHANGED' },
])('$label stale fence rejects', async ({ change, code }) => {
  await f.http.deny(await f.post(c, { ...f.body(c), ...change() }), 409, code);
  await f.http.unchanged(c);
});
it('H22 repeated genuine cookieCSRF admission is receipt-idempotent', async () => {
  await f.http.ok(await f.post(c), [c.message], 0);
  await f.http.ok(await f.post(c), [c.message], 0);
  expect(await f.http.effects(c)).toEqual({ receipts: 1, intents: 1, audits: 1 });
});
it('H23 missing CSRF cannot write', async () => {
  const headers = f.http.headers();
  delete headers['x-csrf-token'];
  await f.http.deny(
    await fetch(f.client.base + '/api/v1/subjects/' + c.subject.id + '/read', {
      method: 'POST',
      headers,
      body: JSON.stringify(f.body(c)),
      signal: AbortSignal.timeout(15000),
    }),
    403,
    'ACCESS_DENIED',
  );
  await f.http.unchanged(c);
});
it('H24 actual historyGET never marks local receipts', async () => {
  const response = await fetch(f.client.base + '/api/v1/subjects/' + c.subject.id + '/history', {
    headers: f.auth.headers(f.owner),
    signal: AbortSignal.timeout(15000),
  });
  expect(response.status).toBe(200);
  expect(
    MessageBoxHistoryResponse.parse(await response.json()).items.some(
      (item) => item.id === c.message,
    ),
  ).toBe(true);
  await f.http.unchanged(c);
});
it('H25 lost actual committed HTTP response safely retries exact IDs', async () => {
  await f.arm(c, 'drop-response');
  await expect(f.post(c)).rejects.toThrow();
  await f.client.wait('dropped');
  expect(await f.http.effects(c)).toEqual({ receipts: 1, intents: 1, audits: 1 });
  await f.http.ok(await f.post(c), [c.message], 0);
  expect(await f.http.effects(c)).toEqual({ receipts: 1, intents: 1, audits: 1 });
});
it('H26 unrelatedempty NULLcutoff account cannot block permittedA', async () => {
  await f.nullAccount(c);
  await f.http.ok(await f.post(c), [c.message], 0);
});
it('H27 hiddenmessages NULLcutoff account cannot leak or block permittedA', async () => {
  await f.nullAccount(c);
  await f.message(c, {
    routeIndex: 1,
    sessionId: null,
    historyGroupId: f.seedState.group(f.owner, 1),
  });
  await f.http.ok(await f.post(c), [c.message], 0);
});
it('H28 outboundonly NULLcutoff account cannot block permittedA', async () => {
  await f.nullAccount(c);
  await f.message(c, { routeIndex: 1, direction: 'outbound' });
  await f.http.ok(await f.post(c), [c.message], 0);
});
it('H29 relevantrequested NULLcutoff fails503 atomically', async () => {
  const relevant = await f.message(c, { routeIndex: 1 });
  await f.nullAccount(c);
  await f.http.deny(
    await f.post(c, f.body(c, [c.message, relevant])),
    503,
    'DEPENDENCY_UNAVAILABLE',
  );
  await f.http.unchanged(c);
});
it('H30 relevantunrequested unread NULLcutoff cannot become falsezero', async () => {
  await f.message(c, { routeIndex: 1 });
  await f.nullAccount(c);
  await f.http.deny(await f.post(c), 503, 'DEPENDENCY_UNAVAILABLE');
  await f.http.unchanged(c);
});
it('H31 alreadyread nonrequested NULLcutoff cannot block permittedA', async () => {
  const other = await f.message(c, { routeIndex: 1 });
  await f.http.ok(await f.post(c, f.body(c, [other])), [other], 1);
  await f.nullAccount(c);
  await f.http.ok(await f.post(c), [c.message], 0);
});

it.each([
  { label: 'H32 blocked membership', kind: 'member' },
  { label: 'H33 suspended tenant', kind: 'tenant' },
  { label: 'H34 supervisor viewer', kind: 'supervisor' },
  { label: 'H35 inaccessible current dialog scope', kind: 'scope' },
] as const)('$label produces no receipt or protected count', async ({ kind }) => {
  await authorityNegative(f, c, kind);
});
it('H36 new genuine takeover owner has independent exact receipts', async () => {
  const id = await f.message(c, {
    sessionId: null,
    source: 'history',
    occurredAt: '2030-01-01T00:00:00Z',
  });
  await f.http.ok(await f.post(c, f.body(c, [id])), [id], 1);
  const takeover = await f.session(c, 'takeover', f.viewer);
  expect(takeover.status).toBe(200);
  const responsibility = MessageBoxSessionCommandResponse.parse(await takeover.json()).current
    .responsibility;
  if (responsibility?.state !== 'active') throw new Error('Actual takeover absent');
  expect(responsibility.owner_user_id).toBe(f.viewer.actorId);
  const body = { ...f.body(c, [id]), session_id: responsibility.session_id };
  await f.http.ok(await f.post(c, body, f.viewer), [id], 0);
  expect((await f.http.effects(c)).receipts).toBe(2);
  const rows = await f.access.database.admin.query(
    'SELECT session_id,reader_id,message_id FROM messaging.message_reads WHERE tenant_id=$1 AND message_id=ANY($2::uuid[])',
    [f.owner.tenantId, [id]],
  );
  expect(rows.rows).toEqual(
    expect.arrayContaining([
      { session_id: c.session, reader_id: f.owner.actorId, message_id: id },
      { session_id: responsibility.session_id, reader_id: f.viewer.actorId, message_id: id },
    ]),
  );
});

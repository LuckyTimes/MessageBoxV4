import { beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  MessageBoxDeletionCommandResponse,
  MessageBoxDeletionPreviewResponse,
  MessageBoxSessionCommandResponse,
  type MessageBoxHistoryResponse,
} from '@app/contracts';
import { openArchiveHistoryHttpFixture } from '../fixtures/history-http.js';
import { HistoryAccessFixtures } from '../fixtures/history-access-fixtures.js';
import { historyCutoff } from '../fixtures/history-seed.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';

let f: Awaited<ReturnType<typeof openArchiveHistoryHttpFixture>>;
let a: HistoryAccessFixtures;
beforeAll(async () => {
  f = await openArchiveHistoryHttpFixture();
  a = new HistoryAccessFixtures(f);
  return () => f.close();
});

it.each(['manager', 'supervisor'] as const)(
  '%s allowed current and historical group',
  async (role) => {
    const c = await a.mixed(role);
    await a.exact(c, c.visible);
  },
);
it('tenant admin historical access', async () => {
  const c = await a.mixed('tenant_admin');
  await a.exact(c, [...c.visible, ...c.hidden]);
});
it('closed disallowed session omits messages and both markers', async () => {
  const c = await a.mixed();
  await a.exact(c, c.visible);
  expect(c.hidden).toHaveLength(3);
});
it('current group transfer does not grant old group history', async () => {
  const s = await f.seed({ actorRole: 'manager', targetRole: 'tenant_admin' });
  const subject = await f.seedState.subject(s, { groupId: f.seedState.group(s, 1) });
  a.writer.track(s, subject);
  const session = await f.seedState.session(s, subject);
  const hidden = await f.seedState.message(s, subject, { sessionId: session });
  const visible = await f.seedState.message(s, subject, { historyGroupId: f.seedState.group(s) });
  await f.error(await f.get(s, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  await a.writer.change(s, subject, 'transfer');
  const page = await f.page(await f.get(s, subject.id));
  expect(page.items.map((item) => item.id)).toEqual([visible]);
  expect(JSON.stringify(page)).not.toContain(hidden);
  expect(JSON.stringify(page)).not.toContain(session);
});
it('linked old-subject session retains original group ACL', async () => {
  const c = await a.linked();
  await a.exact(c, c.visible);
});
it('other tenant subject uniform denial', async () => {
  const c = await a.basic(),
    other = await a.basic();
  await f.error(await f.get(other.s, c.subject.id), 404, 'RESOURCE_UNAVAILABLE');
});
it('same external ID across accounts stays distinct', async () => {
  const s = await f.seed({ actorRole: 'manager', targetRole: 'tenant_admin' });
  const subject = await f.seedState.subject(s, { accountIds: s.accountIds.slice(0, 2) });
  const first = await f.seedState.message(s, subject, { externalId: 'shared-external' });
  const second = await f.seedState.message(s, subject, {
    externalId: 'shared-external',
    routeIndex: 1,
  });
  const page = await f.page(await f.get(s, subject.id));
  expect(page.items.map((item) => item.id).sort()).toEqual([first, second].sort());
});
it('ungrouped current subject requires permitted account', async () => {
  const s = await f.seed({ actorRole: 'manager', targetRole: 'tenant_admin' });
  const allowed = await f.seedState.subject(s, { groupId: null });
  await f.seedState.message(s, allowed, { historyGroupId: null });
  const denied = await f.seedState.subject(s, { groupId: null, accountIds: [] });
  expect((await f.page(await f.get(s, allowed.id))).items).toHaveLength(1);
  await f.error(await f.get(s, denied.id), 404, 'RESOURCE_UNAVAILABLE');
});
it('sessionless history group remains constrained', async () => {
  const c = await a.basic();
  const hidden = await f.seedState.message(c.s, c.subject, {
    historyGroupId: f.seedState.group(c.s, 1),
  });
  const page = await f.page(await f.get(c.s, c.subject.id));
  expect(page.items.map((item) => item.id)).toEqual([c.message]);
  expect(JSON.stringify(page)).not.toContain(hidden);
});
it('hidden-only history gives empty metadata', async () => {
  const s = await f.seed({ actorRole: 'manager', targetRole: 'tenant_admin' }),
    subject = await f.seedState.subject(s);
  const session = await f.seedState.session(s, subject, { groupId: f.seedState.group(s, 1) });
  await f.seedState.message(s, subject, { sessionId: session });
  const page = await f.page(await f.get(s, subject.id));
  expect(page).toMatchObject({
    items: [],
    has_more: false,
    older_cursor: null,
    newer_cursor: null,
  });
  expect(JSON.stringify(page)).not.toContain(session);
});
it('hidden >50 facts do not consume visible page quotas', async () => {
  const c = await a.basic();
  const hidden: string[] = [];
  for (let index = 0; index < 51; index += 1)
    hidden.push(
      await f.seedState.message(c.s, c.subject, { historyGroupId: f.seedState.group(c.s, 1) }),
    );
  const page = await f.page(await f.get(c.s, c.subject.id));
  expect(page.items.map((item) => item.id)).toEqual([c.message]);
  expect(page.has_more).toBe(false);
  for (const id of hidden) expect(JSON.stringify(page)).not.toContain(id);
});

function subjectRequest(
  actor: PolicyScenario,
  subjectId: string,
  route: 'deletion-preview' | 'deletion-commands' | 'session-commands',
  body?: object,
): Promise<Response> {
  const target = new URL(route, f.endpoint(subjectId));
  return fetch(target, {
    headers: f.http.headers(actor),
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  });
}

async function archive(actor: PolicyScenario, subjectId: string) {
  const preview = await subjectRequest(actor, subjectId, 'deletion-preview');
  expect(preview.status).toBe(200);
  const confirmed = MessageBoxDeletionPreviewResponse.parse(await preview.json());
  expect(confirmed.available_operations).toEqual(['archive']);
  const response = await subjectRequest(actor, subjectId, 'deletion-commands', {
    operation: 'archive',
    deletion_version: confirmed.deletion_version,
    idempotency_key: randomUUID(),
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const { current } = MessageBoxDeletionCommandResponse.parse(await response.json());
  expect(current.archived).toBe(true);
  f.observations.push({ kind: 'archive', subjectId, status: response.status, current });
  return current;
}

async function resume(actor: PolicyScenario, archived: MessageBoxHistoryResponse) {
  const response = await subjectRequest(actor, archived.subject_id, 'session-commands', {
    action: 'start',
    resume_archived: true,
    idempotency_key: randomUUID(),
    expected_version: archived.subject_version,
    expected_assignment_version: archived.assignment_version,
    dialog_generation: archived.dialog_generation,
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const { current } = MessageBoxSessionCommandResponse.parse(await response.json());
  expect(current.responsibility?.state).toBe('active');
  f.observations.push({
    kind: 'resume',
    subjectId: archived.subject_id,
    status: response.status,
    generation: current.dialog_generation,
  });
  return current;
}

function messages(page: MessageBoxHistoryResponse) {
  return page.items.filter((item) => item.kind === 'message');
}

function assertHidden(page: MessageBoxHistoryResponse, ids: readonly string[]): void {
  for (const id of ids) expect(JSON.stringify(page)).not.toContain(id);
}

it('retains ordered messages and D02 fences through archive and explicit resume', async () => {
  const { s, subject, visible, hidden } = await a.mixed();
  const tenantAdmin = await f.otherPrincipal(s);
  const foreign = await a.basic();
  const active = await f.seedState.session(s, subject, { endedAt: null });
  const boundary = await f.seedState.message(s, subject, { occurredAt: historyCutoff });
  const newer = await f.seedState.message(s, subject, {
    sessionId: active,
    occurredAt: '2026-11-09T12:00:00.123457+00:00',
  });
  const beforeCutoff = await f.seedState.message(s, subject, {
    occurredAt: '2026-11-08T23:59:59.999999+00:00',
  });
  const excluded = [...hidden, beforeCutoff];

  const live = await f.page(await f.get(s, subject.id));
  const retained = messages(live);
  expect(retained.map((item) => item.id)).toEqual([boundary, visible[0], newer]);
  expect(retained.map((item) => item.attachments)).toEqual([[], [], []]);
  assertHidden(live, excluded);

  const result = await archive(tenantAdmin, subject.id);
  expect(result.dialog_generation).toBe(live.dialog_generation + 1);
  const archivedState = await f.state.fingerprint(s.tenantId);
  const archived = await f.page(await f.get(s, subject.id));
  expect(archived.dialog_generation).toBe(result.dialog_generation);
  expect(messages(archived)).toEqual(retained);
  expect(archived.items).toContainEqual(
    expect.objectContaining({
      id: active + ':end',
      close_reason: 'archive',
    }),
  );
  assertHidden(archived, excluded);
  await f.error(await f.get(s, subject.id, f.continuation(live, 'newer')), 409, 'CURSOR_EXPIRED');
  await f.error(await f.get(foreign.s, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  expect(await f.state.fingerprint(s.tenantId)).toBe(archivedState);

  await a.writer.change(s, subject, 'deny');
  await f.error(
    await f.get(s, subject.id, f.continuation(archived, 'newer')),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  await a.writer.change(s, subject, 'transfer');

  const resumed = await resume(s, archived);
  expect(resumed.dialog_generation).toBe(archived.dialog_generation + 1);
  const resumedState = await f.state.fingerprint(s.tenantId);
  const fresh = await f.page(await f.get(s, subject.id));
  expect(fresh.dialog_generation).toBe(resumed.dialog_generation);
  expect(messages(fresh)).toEqual(retained);
  assertHidden(fresh, excluded);
  await f.error(
    await f.get(s, subject.id, f.continuation(archived, 'newer')),
    409,
    'CURSOR_EXPIRED',
  );
  expect(await f.state.fingerprint(s.tenantId)).toBe(resumedState);
}, 20000);

import { attachmentPins, recordAttachmentClosure } from '../fixtures/dialog-attachment-closure.js';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { openDialogListFixture, type DialogListFixture } from '../fixtures/dialog-list.js';
import type { CardScenario } from '../fixtures/contact-facade.js';
let f: DialogListFixture;
let before: Readonly<Record<string, string>>;
let ownTenantIds: string[];
beforeEach(async () => {
  ownTenantIds = [];
  before = await attachmentPins();
  f = await openDialogListFixture();
});
afterEach(async () => {
  let closed = false;
  try {
    await f.close();
    closed = true;
  } finally {
    await recordAttachmentClosure(before, {
      kind: 'read-eligibility',
      ownTenantIds,
      fixtureCloseCompleted: closed,
      exit: null,
    });
  }
});
async function seed(): Promise<CardScenario> {
  const scenario = await f.seed();
  ownTenantIds.push(scenario.tenantId);
  return scenario;
}
async function sessionTime(
  s: CardScenario,
  id: string,
  time: Readonly<{ start: string; end?: string }>,
): Promise<void> {
  await f.cards.access.database.admin.query(
    "UPDATE messaging.responsibilities SET started_at=$3,ended_at=$4,close_reason=CASE WHEN $4::timestamptz IS NULL THEN NULL ELSE 'closed' END WHERE tenant_id=$1 AND id=$2",
    [s.tenantId, id, time.start, time.end ?? null],
  );
}
it('uses exact inclusive history start and active group eligibility after current and historical visibility', async () => {
  const s = await seed(),
    subject = await f.cards.contact(s),
    session = await f.responsibility(s, subject);
  await sessionTime(s, session.sessionId, { start: '2020-01-01T00:00:00Z' });
  await f.message(s, subject, { occurredAt: '2019-12-31T23:59:59.999999Z' });
  await f.message(s, subject, { occurredAt: '2020-01-01T00:00:00Z' });
  const incoming = await f.message(s, subject, { occurredAt: '2020-01-02T00:00:00Z' });
  await f.cards.access.database.admin.query(
    "UPDATE messaging.messages SET source='incoming' WHERE tenant_id=$1 AND id=$2",
    [s.tenantId, incoming.id],
  );
  const wrongGroup = await f.message(s, subject, { occurredAt: '2020-01-02T00:00:00Z' });
  await f.cards.access.database.admin.query(
    'UPDATE messaging.messages SET history_group_id=$3 WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, wrongGroup.id, await f.cards.group(s)],
  );
  await f.message(s, subject, { direction: 'outbound', occurredAt: '2020-01-02T00:00:00Z' });
  await f.message(s, subject, { hidden: true, occurredAt: '2020-01-02T00:00:00Z' });
  expect((await f.list(s)).items.find((row) => row.id === subject)).toMatchObject({
    unread_count: 1,
    unassigned_count: 5,
  });
});
it('uses the strict maximum relevant previous-session end including a preserved linked historical session', async () => {
  const s = await seed(),
    subject = await f.cards.contact(s),
    priorSubject = await f.cards.contact(s);
  const own = await f.responsibility(s, subject, { ended: true });
  const linked = await f.responsibility(s, priorSubject, { ended: true });
  const unrelated = await f.responsibility(s, await f.cards.contact(s), { ended: true });
  await sessionTime(s, own.sessionId, {
    start: '2020-01-01T00:00:00Z',
    end: '2020-01-01T12:00:00Z',
  });
  await sessionTime(s, linked.sessionId, {
    start: '2020-01-01T00:00:00Z',
    end: '2020-01-02T00:00:00Z',
  });
  await sessionTime(s, unrelated.sessionId, {
    start: '2020-01-01T00:00:00Z',
    end: '2020-01-03T00:00:00Z',
  });
  await f.message(s, subject, {
    sessionId: linked.sessionId,
    direction: 'outbound',
    occurredAt: '2020-01-01T00:00:00Z',
  });
  await f.message(s, subject, { occurredAt: '2020-01-01T23:59:59.999999Z' });
  await f.message(s, subject, { occurredAt: '2020-01-02T00:00:00Z' });
  await f.message(s, subject, { occurredAt: '2020-01-02T00:00:00.000001Z' });
  expect((await f.list(s)).items.find((row) => row.id === subject)).toMatchObject({
    unread_count: 1,
    unassigned_count: 3,
  });
});
it('respects a real hidden active responsibility rather than falling back to a nonexistent-session unread rule', async () => {
  const s = await seed(),
    subject = await f.cards.contact(s);
  const session = await f.responsibility(s, subject, { groupId: await f.cards.group(s, false) });
  await sessionTime(s, session.sessionId, { start: '2020-01-01T00:00:00Z' });
  await f.message(s, subject, { occurredAt: '2020-01-02T00:00:00Z' });
  expect((await f.list(s)).items.find((row) => row.id === subject)).toMatchObject({
    responsibility: null,
    unread_count: 0,
    unassigned_count: 1,
  });
  await sessionTime(s, session.sessionId, {
    start: '2020-01-01T00:00:00Z',
    end: '2020-01-01T12:00:00Z',
  });
  expect((await f.list(s)).items.find((row) => row.id === subject)).toMatchObject({
    responsibility: { state: 'none' },
    unread_count: 1,
    unassigned_count: 1,
  });
});

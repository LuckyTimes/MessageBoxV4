import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxCreatedContactResponse } from '@app/contracts';
import {
  openContactsHttpFixture,
  type ContactsHttpFixture,
  type ContactsHttpScenario,
} from '../fixtures/contacts-http.js';

type Effects = Readonly<{
  subjects: number;
  contacts: number;
  audits: number;
  users: number;
  memberships: number;
  credentials: number;
  sessions: number;
  conversations: number;
  responsibilities: number;
  messages: number;
  ledgerRelation: string | null;
  intentsRelation: string | null;
}>;
type StoredContact = Readonly<{
  id: string;
  groupId: string | null;
  displayName: string;
  phones: string;
}>;
let fixture: ContactsHttpFixture;
beforeAll(async () => {
  fixture = await openContactsHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});

async function groups(
  s: ContactsHttpScenario,
): Promise<Readonly<{ first: string; other: string }>> {
  const first = randomUUID();
  const other = randomUUID();
  const admin = fixture.access.database.admin;
  await admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$3,'a-default'),($2,$3,'z-override')",
    [first, other, s.tenantId],
  );
  await admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$3,$4,$5),($2,$3,$4,$6)',
    [randomUUID(), randomUUID(), s.tenantId, s.actorId, first, other],
  );
  return { first, other };
}
async function effects(s: ContactsHttpScenario): Promise<Effects> {
  const result = await fixture.access.database.admin.query<Effects>(
    `SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects,
    (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts,
    (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audits,
    (SELECT count(*)::int FROM identity.users WHERE tenant_id=$1) AS users,
    (SELECT count(*)::int FROM identity.memberships WHERE tenant_id=$1) AS memberships,
    (SELECT count(*)::int FROM identity.password_credentials WHERE tenant_id=$1) AS credentials,
    (SELECT count(*)::int FROM identity.local_auth_sessions WHERE tenant_id=$1) AS sessions,
    (SELECT count(*)::int FROM messaging.conversations WHERE tenant_id=$1) AS conversations,
    (SELECT count(*)::int FROM messaging.responsibilities WHERE tenant_id=$1) AS responsibilities,
    (SELECT count(*)::int FROM messaging.messages WHERE tenant_id=$1) AS messages,
    to_regclass('messaging.dialog_commands')::text AS "ledgerRelation",
    to_regclass('messaging.change_intents')::text AS "intentsRelation"`,
    [s.tenantId],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Missing actual create effect counts');
  return row;
}
async function stored(s: ContactsHttpScenario): Promise<readonly StoredContact[]> {
  const result = await fixture.access.database.admin.query<StoredContact>(
    'SELECT s.id,s.current_group_id AS "groupId",s.display_name AS "displayName",c.phones::text AS phones FROM messaging.subjects s JOIN messaging.contacts c ON c.tenant_id=s.tenant_id AND c.id=s.id WHERE s.tenant_id=$1 ORDER BY s.id',
    [s.tenantId],
  );
  return result.rows;
}
function post(s: ContactsHttpScenario, body: string): Promise<Response> {
  return fetch(fixture.endpoint, { method: 'POST', headers: fixture.headers(s), body });
}
async function created(response: Response): Promise<MessageBoxCreatedContactResponse> {
  expect(response.status).toBe(201);
  return MessageBoxCreatedContactResponse.parse(await response.json());
}
async function onlyCreates(s: ContactsHttpScenario, before: Effects, count: number): Promise<void> {
  expect(await effects(s)).toEqual({
    ...before,
    subjects: before.subjects + count,
    contacts: before.contacts + count,
    audits: before.audits + count,
  });
}
it('creates two identical parallel POST bodies as distinct default-group contacts and honors an explicit other group without side identities or sends', async () => {
  const s = await fixture.seed({ role: 'manager', actorOwner: false });
  const group = await groups(s);
  const before = await effects(s);
  expect(before.ledgerRelation).toBeNull();
  expect(before.intentsRelation).toBeNull();
  const body = JSON.stringify({ display_name: 'Equal contact', phones: ['+700'] });
  const [first, second] = await Promise.all([post(s, body), post(s, body)]);
  const replies = await Promise.all([created(first), created(second)]);
  const rows = await stored(s);
  expect(new Set(replies.map((reply) => reply.id)).size).toBe(2);
  expect(rows).toHaveLength(2);
  expect(rows.map((row) => row.id).sort()).toEqual(replies.map((reply) => reply.id).sort());
  for (const row of rows)
    expect(row).toMatchObject({
      groupId: group.first,
      displayName: 'Equal contact',
      phones: '["+700"]',
    });
  await onlyCreates(s, before, 2);
  const override = await created(
    await post(
      s,
      JSON.stringify({ display_name: 'Equal contact', phones: ['+700'], group_id: group.other }),
    ),
  );
  const final = await stored(s);
  expect(final).toHaveLength(3);
  expect(new Set(final.map((row) => row.id)).size).toBe(3);
  expect(final.find((row) => row.id === override.id)?.groupId).toBe(group.other);
  expect(final.filter((row) => row.id !== override.id)).toEqual(rows);
  await onlyCreates(s, before, 3);
});
it('performs an authorized identical POST repeat as a new resource after discarding the first known successful response', async () => {
  const s = await fixture.seed({ role: 'manager', actorOwner: false });
  const group = await groups(s);
  const before = await effects(s);
  const body = JSON.stringify({ display_name: 'Repeated contact', phones: ['+701'] });
  const first = await post(s, body);
  expect(first.status).toBe(201);
  await first.arrayBuffer();
  const committed = await stored(s);
  expect(committed).toHaveLength(1);
  await onlyCreates(s, before, 1);
  const repeated = await created(await post(s, body));
  const rows = await stored(s);
  expect(rows).toHaveLength(2);
  expect(repeated.id).not.toBe(committed[0]?.id);
  expect(new Set(rows.map((row) => row.id)).size).toBe(2);
  expect(rows.map((row) => row.id)).toContain(repeated.id);
  for (const row of rows)
    expect(row).toMatchObject({
      groupId: group.first,
      displayName: 'Repeated contact',
      phones: '["+701"]',
    });
  await onlyCreates(s, before, 2);
});

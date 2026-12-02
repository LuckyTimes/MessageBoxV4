import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MessageBoxContactListResponse,
  MessageBoxCreatedContactResponse,
  MessageBoxApiError,
} from '@app/contracts';
import {
  openContactsHttpFixture,
  type ContactsHttpFixture,
  type ContactsHttpScenario,
} from '../fixtures/contacts-http.js';

let fixture: ContactsHttpFixture;
beforeAll(async () => {
  fixture = await openContactsHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
function get(s: ContactsHttpScenario, query = '', headers: Record<string, string> = {}) {
  return fetch(fixture.endpoint + query, { headers: { cookie: s.cookie, ...headers } });
}
async function page(s: ContactsHttpScenario, query = '') {
  const response = await get(s, query);
  expect(response.status).toBe(200);
  return MessageBoxContactListResponse.parse(await response.json());
}
async function batch(s: ContactsHttpScenario) {
  await fixture.access.database.admin.query(
    "WITH inserted AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) SELECT gen_random_uuid(),$1,'contact','Contact ' || lpad(n::text,3,'0') FROM generate_series(1,56) n RETURNING id,tenant_id) INSERT INTO messaging.contacts(id,tenant_id,phones) SELECT id,tenant_id,'[]'::jsonb FROM inserted",
    [s.tenantId],
  );
}
async function contact(s: ContactsHttpScenario, name = 'Visible', groupId: string | null = null) {
  const id = randomUUID();
  await fixture.access.database.admin.query(
    "WITH inserted AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact',$3,$4) RETURNING id,tenant_id) INSERT INTO messaging.contacts(id,tenant_id,phones) SELECT id,tenant_id,'[\"phone-only\"]'::jsonb FROM inserted",
    [id, s.tenantId, name, groupId],
  );
  return id;
}
async function expired(response: Response) {
  expect(response.status).toBe(409);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('CURSOR_EXPIRED');
}
function continuation(cursor: string | null, prefix = '?') {
  if (!cursor) throw new Error('Expected continuation');
  return prefix + 'cursor=' + encodeURIComponent(cursor);
}
it('compiled root creates a contact and lists it through actual password login and cookie admission', async () => {
  const s = await fixture.seed();
  const response = await fetch(fixture.endpoint, {
    method: 'POST',
    headers: fixture.headers(s),
    body: JSON.stringify({ display_name: ' New contact ', phones: ['+123'] }),
  });
  expect(response.status).toBe(201);
  const created = MessageBoxCreatedContactResponse.parse(await response.json());
  expect((await page(s)).items).toEqual([created]);
});
it('returns fifty plus six unique ordered contacts and supports unchanged continuation replay', async () => {
  const s = await fixture.seed();
  await batch(s);
  const first = await page(s);
  const second = await page(s, continuation(first.next_cursor));
  expect(first.items).toHaveLength(50);
  expect(second.items).toHaveLength(6);
  expect(second.next_cursor).toBeNull();
  expect(new Set([...first.items, ...second.items].map((item) => item.id)).size).toBe(56);
  expect(first.items[0]?.display_name).toBe('Contact 001');
  expect(second.items[5]?.display_name).toBe('Contact 056');
  expect(await page(s, continuation(first.next_cursor))).toEqual(second);
});
it('empty cursor restarts the first page while malformed nonempty cursor fails closed', async () => {
  const s = await fixture.seed();
  await contact(s);
  expect(await page(s, '?cursor=')).toEqual(await page(s));
  await expired(await get(s, '?cursor=not-a-token'));
});
it('search is name-only with source wildcards and deterministic equal-name ordering', async () => {
  const s = await fixture.seed();
  const ids = [await contact(s, 'Alpha'), await contact(s, 'Alpha')].sort();
  await contact(s, 'Beta');
  expect((await page(s, '?q=a_ph%25')).items.map((item) => item.id)).toEqual(ids);
  expect((await page(s, '?q=phone-only')).items).toEqual([]);
  expect(await page(s, '?q=absent')).toEqual({ items: [], next_cursor: null });
});
it.each(['?q=Contact&', '?queue=other&', '?group_ids=other&'])(
  'binds continuation to the entire raw query %s',
  async (prefix) => {
    const s = await fixture.seed();
    await batch(s);
    const first = await page(s);
    await expired(await get(s, continuation(first.next_cursor, prefix)));
  },
);
it('rejects another tenant cursor without revealing foreign contact data', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  await batch(a);
  const first = await page(a);
  await expired(await get(b, continuation(first.next_cursor)));
  expect((await page(b)).items).toEqual([]);
});
it('rejects an altered encrypted continuation envelope', async () => {
  const s = await fixture.seed();
  await batch(s);
  const first = await page(s);
  if (!first.next_cursor) throw new Error('Expected continuation');
  await expired(await get(s, continuation(first.next_cursor + 'x')));
});
it('invalidates a cursor after a visible result change', async () => {
  const s = await fixture.seed();
  await batch(s);
  const first = await page(s);
  await contact(s, 'Another');
  await expired(await get(s, continuation(first.next_cursor)));
});
it('hidden contact metadata changes leave an authorized continuation valid', async () => {
  const s = await fixture.seed();
  await batch(s);
  const first = await page(s);
  await fixture.access.database.admin.query(
    'UPDATE messaging.subjects SET updated_at=now() WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect((await page(s, continuation(first.next_cursor))).items).toHaveLength(6);
});
it.each(['?q=one&q=two', '?cursor=one&cursor=two'])(
  'rejects repeated scalar query input %s',
  async (query) => {
    const response = await get(await fixture.seed(), query);
    expect(response.status).toBe(400);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('VALIDATION_FAILED');
  },
);
it('rejects bearer credentials even alongside a valid local cookie', async () => {
  const response = await get(await fixture.seed(), '', { authorization: 'Bearer invalid' });
  expect(response.status).toBe(403);
});
it('rejects duplicate session cookies', async () => {
  const s = await fixture.seed();
  expect((await get(s, '', { cookie: s.cookie + '; ' + s.cookie })).status).toBe(403);
});
it('rejects an anonymous list request', async () => {
  expect((await fetch(fixture.endpoint)).status).toBe(401);
});
it('rejects revoked and expired sessions before projecting contacts', async () => {
  const revoked = await fixture.seed();
  await fixture.access.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
    [revoked.tenantId],
  );
  expect((await get(revoked)).status).toBe(401);
  const expiredSession = await fixture.seed();
  await fixture.access.database.admin.query(
    "UPDATE identity.local_auth_sessions SET created_at=now()-interval '1 hour', expires_at=now()-interval '1 second' WHERE tenant_id=$1",
    [expiredSession.tenantId],
  );
  expect((await get(expiredSession)).status).toBe(401);
});
it('current group removal hides a contact on the next request without cached authority', async () => {
  const s = await fixture.seed({ role: 'manager', actorOwner: false });
  const groupId = randomUUID();
  await fixture.access.database.admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Visible')",
    [groupId, s.tenantId],
  );
  await fixture.access.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), s.tenantId, s.actorId, groupId],
  );
  const id = await contact(s, 'Allowed', groupId);
  expect((await page(s)).items.map((item) => item.id)).toEqual([id]);
  await fixture.access.database.admin.query(
    'DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.actorId],
  );
  expect((await page(s)).items).toEqual([]);
});
it('returns a safe dependency error for malformed persisted identity rather than partial success', async () => {
  const s = await fixture.seed();
  const id = await contact(s);
  await fixture.access.database.admin.query(
    'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,\'private-peer\',\'{"messenger":"invalid","secret":"PRIVATE"}\'::jsonb,\'unknown\')',
    [randomUUID(), s.tenantId, id, randomUUID()],
  );
  const response = await get(s);
  expect(response.status).toBe(503);
  const body = await response.text();
  expect(MessageBoxApiError.parse(JSON.parse(body)).error.code).toBe('DEPENDENCY_UNAVAILABLE');
  expect(body).not.toContain('PRIVATE');
  expect(body).not.toContain('private-peer');
});

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxDialogListResponse } from '@app/contracts';
import {
  openDialogListHttpFixture,
  type DialogListHttpFixture,
} from '../fixtures/dialog-list-http.js';

let fixture: DialogListHttpFixture;
beforeAll(async () => {
  fixture = await openDialogListHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
async function error(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  const body = MessageBoxApiError.parse(await response.json());
  expect(body.error.code).toBe(code);
  expect(body.error).not.toHaveProperty('details');
}
async function body(response: Response) {
  expect(response.status).toBe(200);
  return MessageBoxDialogListResponse.parse(await response.json());
}
it('uses actual compiled AppModule GET/DI/contracts with safe metadata, no-store and no read effects', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  await fixture.conversation(s, id);
  const before = await fixture.counts(s);
  const response = await fixture.list(s);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const result = await body(response);
  expect(result.items.map((row) => row.id)).toEqual([id]);
  expect(result.items[0]?.conversations[0]?.external_conversation_id).toBe('Opaque-External-AbC');
  expect(JSON.stringify(result)).not.toContain('MUST_NOT_LEAK');
  expect(await fixture.counts(s)).toEqual(before);
});
it('distinguishes successful empty list from a genuine owning projection error', async () => {
  const s = await fixture.seed();
  expect(await body(await fixture.list(s))).toEqual({ items: [], next_cursor: null });
  await fixture.conversation(s, await fixture.contact(s), false);
  await error(await fixture.list(s), 503, 'DEPENDENCY_UNAVAILABLE');
});
it.each(['manager', 'supervisor', 'tenant_admin', 'owner'] as const)(
  'uses current real %s membership, not browser role claims',
  async (role) => {
    const s = await fixture.seedRole(role);
    const visible = await fixture.contact(s);
    const hidden = await fixture.contact(s, { visible: false });
    const result = await body(
      await fixture.list(s, '', {
        'x-tenant-id': randomUUID(),
        'x-user-id': randomUUID(),
        'x-role': 'tenant_admin',
      }),
    );
    const admin = role === 'tenant_admin' || role === 'owner';
    expect(result.items.map((row) => row.id).sort()).toEqual(
      admin ? [visible, hidden].sort() : [visible],
    );
  },
);
it.each(['missing', 'invalid', 'bearer-with-cookie', 'bearer-only'] as const)(
  'denies actual %s authentication without cookie fallback',
  async (mode) => {
    const s = await fixture.seed();
    await fixture.contact(s);
    const scenario = mode === 'missing' || mode === 'bearer-only' ? undefined : s;
    const headers: Readonly<Record<string, string>> =
      mode === 'invalid'
        ? { cookie: 'mb_session=invalid' }
        : mode.startsWith('bearer')
          ? { authorization: 'Bearer untrusted-purpose' }
          : {};
    await error(
      await fixture.list(scenario, '', headers),
      mode.startsWith('bearer') ? 403 : 401,
      mode.startsWith('bearer') ? 'ACCESS_DENIED' : 'SESSION_UNAVAILABLE',
    );
  },
);
it.each(['user', 'membership', 'session'] as const)(
  'denies actual disabled/revoked %s on fresh request',
  async (change) => {
    const s = await fixture.seed();
    await fixture.contact(s);
    expect((await fixture.list(s)).status).toBe(200);
    await fixture.changeIdentity(s, change);
    await error(await fixture.list(s), 401, 'SESSION_UNAVAILABLE');
  },
);
it.each([
  '?mode=bad',
  '?group_ids=bad',
  '?account_id=bad',
  '?tenant_id=forged',
  '?purpose=full_iframe',
])('rejects malformed/extra query context %s', async (query) => {
  await error(await fixture.list(await fixture.seed(), query), 400, 'VALIDATION_FAILED');
});
it('rejects a real GET JSON body without protected effects', async () => {
  const s = await fixture.seed();
  const before = await fixture.counts(s);
  const response = await fixture.bodyList(s);
  expect(response.status).toBe(400);
  expect(MessageBoxApiError.parse(JSON.parse(response.body)).error.code).toBe('VALIDATION_FAILED');
  expect(await fixture.counts(s)).toEqual(before);
});
it('keeps tenant isolation for the same opaque external conversation IDs', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const own = await fixture.contact(a);
  await fixture.conversation(a, own);
  await fixture.conversation(b, await fixture.contact(b));
  expect((await body(await fixture.list(a))).items.map((row) => row.id)).toEqual([own]);
});
it('preserves none versus historically hidden active responsibility and mine privacy', async () => {
  const s = await fixture.seed();
  const none = await fixture.contact(s);
  const hidden = await fixture.contact(s);
  const privateRow = await fixture.responsibility(s, hidden, false);
  const result = await body(await fixture.list(s));
  expect(result.items.find((row) => row.id === none)?.responsibility).toEqual({ state: 'none' });
  expect(result.items.find((row) => row.id === hidden)?.responsibility).toBeNull();
  expect(JSON.stringify(result)).not.toContain(privateRow.session_id);
  expect((await body(await fixture.list(s, '?mode=mine'))).items).toEqual([]);
});
it('binds actual continuation to actor/tenant/filter context and returns uniform safe409', async () => {
  const s = await fixture.seed();
  for (let index = 0; index < 51; index += 1) await fixture.contact(s);
  const first = await body(await fixture.list(s));
  if (!first.next_cursor) throw new Error('Expected continuation');
  const cursor = 'cursor=' + encodeURIComponent(first.next_cursor);
  expect((await body(await fixture.list(s, '?' + cursor))).items).toHaveLength(1);
  for (const suffix of ['&mode=mine', '&q=nonmatching'])
    await error(await fixture.list(s, '?' + cursor + suffix), 409, 'CURSOR_EXPIRED');
  const other = await fixture.seed();
  await error(await fixture.list(other, '?' + cursor), 409, 'CURSOR_EXPIRED');
  const target = await fixture.targetCookie(s);
  expect((await fixture.list(s, '', { cookie: target })).status).toBe(200);
  await error(await fixture.list(s, '?' + cursor, { cookie: target }), 409, 'CURSOR_EXPIRED');
  await error(
    await fixture.list(s, '?cursor=' + encodeURIComponent(first.next_cursor + 'x')),
    409,
    'CURSOR_EXPIRED',
  );
});

it('uses actual admin catalogue permission for uniform missing/foreign groupfilter denial', async () => {
  const s = await fixture.seed('tenant_admin');
  const foreign = await fixture.seed('tenant_admin');
  const id = await fixture.contact(s);
  const group = await fixture.group(s, true);
  const foreignGroup = await fixture.group(foreign, true);
  await fixture.http.access.database.admin.query(
    'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, id, group],
  );
  expect(
    (await body(await fixture.list(s, '?group_ids=' + group))).items.map((row) => row.id),
  ).toEqual([id]);
  for (const denied of [randomUUID(), foreignGroup])
    await error(await fixture.list(s, '?group_ids=' + denied), 403, 'ACCESS_DENIED');
  expect((await body(await fixture.list(s))).items.map((row) => row.id)).toEqual([id]);
});

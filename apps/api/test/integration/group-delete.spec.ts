import { randomUUID } from 'node:crypto';
import { beforeEach, afterEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openGroupDeleteFixture, type GroupDeleteFixture } from '../fixtures/group-delete.js';
import type { GroupReferenceKind } from '../fixtures/group-delete-state.js';
let f: GroupDeleteFixture;
beforeEach(async () => {
  f = await openGroupDeleteFixture();
});
afterEach(async () => {
  await f.close();
});
it('deletes only a truly free same-tenant group with current CAS and safe204', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s);
  const before = await f.base.state.read(s);
  const r = await f.remove(s, id);
  expect(r.status).toBe(204);
  expect(await r.text()).toBe('');
  expect(r.headers.get('cache-control')).toBe('no-store');
  const remaining = await f.base.access.database.admin.query(
    'SELECT id FROM access.groups WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, id],
  );
  expect(remaining.rowCount).toBe(0);
  const after = await f.base.state.read(s);
  expect(after).toEqual({
    ...before,
    accessIntents: before.accessIntents + 1,
    audits: before.audits + 1,
  });
});
const kinds: GroupReferenceKind[] = [
  'user',
  'account',
  'current',
  'session',
  'message',
  'transfer',
];
it.each(kinds)(
  'denies retained %s references uniformly without rewriting or detaching',
  async (kind) => {
    const s = await f.base.seed(),
      id = await f.state.free(s);
    await f.state.reference(s, id, kind);
    const before = await f.state.snapshot(s);
    const r = await f.remove(s, id);
    expect(r.status).toBe(409);
    expect(MessageBoxApiError.parse(await r.json()).error.code).toBe('ASSIGNMENT_CONFLICT');
    expect(await f.state.snapshot(s)).toEqual(before);
  },
);
it('checks stale version before a reference response', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s);
  await f.state.reference(s, id, 'user');
  const before = await f.state.snapshot(s);
  const r = await f.remove(s, id, 2);
  expect(r.status).toBe(409);
  expect(MessageBoxApiError.parse(await r.json()).error.code).toBe('VERSION_CONFLICT');
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('makes foreign and absent groups equally unavailable without cross-tenant effects', async () => {
  const a = await f.base.seed(),
    b = await f.base.seed(),
    id = await f.state.free(b);
  const beforeA = await f.state.snapshot(a),
    beforeB = await f.state.snapshot(b);
  const foreign = await f.remove(a, id),
    missing = await f.remove(a, randomUUID());
  expect([foreign.status, missing.status]).toEqual([404, 404]);
  expect(await f.state.snapshot(a)).toEqual(beforeA);
  expect(await f.state.snapshot(b)).toEqual(beforeB);
});
it.each(['manager', 'supervisor'] as const)(
  'denies genuine %s deletion credentials',
  async (actorRole) => {
    const s = await f.base.seed({ actorRole }),
      id = await f.state.free(s),
      before = await f.state.snapshot(s);
    expect((await f.remove(s, id)).status).toBe(403);
    expect(await f.state.snapshot(s)).toEqual(before);
  },
);
it.each([0, '1', -1])('denies invalid expectedVersion %s', async (expectedVersion) => {
  const s = await f.base.seed(),
    id = await f.state.free(s),
    before = await f.state.snapshot(s);
  const r = await f.base.http.request(s, {
    method: 'DELETE',
    path: 'groups/' + id,
    body: { expectedVersion },
  });
  expect(r.status).toBe(400);
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('denies browser authority claims before any effects', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s),
    before = await f.state.snapshot(s);
  const r = await f.base.http.request(s, {
    method: 'DELETE',
    path: 'groups/' + id,
    body: { expectedVersion: 1, role: 'tenant_admin', tenantId: s.tenantId },
  });
  expect(r.status).toBe(400);
  expect(await f.state.snapshot(s)).toEqual(before);
});
const headers: Record<string, string>[] = [
  { 'x-csrf-token': '' },
  { origin: 'https://foreign.invalid' },
  { authorization: 'Bearer forbidden' },
  { cookie: '' },
];
it.each(headers)('denies invalid deletion authentication headers %#', async (overrides) => {
  const s = await f.base.seed(),
    id = await f.state.free(s),
    before = await f.state.snapshot(s);
  const r = await f.base.http.request(s, {
    method: 'DELETE',
    path: 'groups/' + id,
    body: { expectedVersion: 1 },
    headers: overrides,
  });
  expect([401, 403]).toContain(r.status);
  expect(await f.state.snapshot(s)).toEqual(before);
});

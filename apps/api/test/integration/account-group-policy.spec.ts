import { randomUUID } from 'node:crypto';
import { beforeEach, afterEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openAccountGroupPolicyFixture,
  type AccountGroupPolicyFixture,
} from '../fixtures/account-group-policy.js';
let f: AccountGroupPolicyFixture;
beforeEach(async () => {
  f = await openAccountGroupPolicyFixture();
});
afterEach(async () => {
  await f.close();
});
it('reads exact safe account Access state without effects', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s),
    before = await f.state.read(s, id);
  const r = await f.base.http.accountGroups(s, id, { method: 'GET' });
  expect(r.status).toBe(200);
  expect(r.headers.get('cache-control')).toBe('no-store');
  expect(await r.json()).toEqual({
    accountId: id,
    accessConfigVersion: 1,
    accessRevision: 1,
    groupIds: [f.base.group(s)],
  });
  expect(await f.state.read(s, id)).toEqual(before);
});
it('prunes only the lost selection with one exact Identity bump and keeps other IDs', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s),
    other = f.base.account(s, 1);
  await f.state.groups(s, other, [f.base.group(s)]);
  await f.base.state.initialSelection(s, [id, other]);
  const before = await f.state.read(s, id);
  expect((await f.put(s, [f.base.group(s, 1)])).status).toBe(200);
  const after = await f.state.read(s, id);
  expect(f.state.user(after, s.targetId)).toMatchObject({
    identityVersion: '9007199254740994',
    accessVersion: '12',
    mode: 'selected',
    selected: [other],
    membershipRevision: '1',
    authRevision: '1',
  });
  expect(f.state.user(after, s.actorId)).toEqual(f.state.user(before, s.actorId));
  expect(after).toMatchObject({
    account: { accessVersion: '2', configVersion: '0', generation: '0' },
    accessRevision: '2',
    identityIntents: 1,
    accessIntents: 1,
    audits: 1,
  });
});
it('keeps reordered noops effectless and checks stale CAS before equality', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s);
  expect((await f.put(s, s.groupIds)).status).toBe(200);
  const before = await f.state.read(s, id);
  expect((await f.put(s, [...s.groupIds].reverse(), 2)).status).toBe(200);
  expect(await f.state.read(s, id)).toEqual(before);
  const r = await f.put(s, s.groupIds);
  expect(r.status).toBe(409);
  expect(MessageBoxApiError.parse(await r.json()).error.code).toBe('VERSION_CONFLICT');
  expect(await f.state.read(s, id)).toEqual(before);
});
it.each(['manager', 'supervisor'] as const)(
  'denies actual %s account authority',
  async (actorRole) => {
    const s = await f.base.seed({ actorRole }),
      id = f.base.account(s),
      before = await f.state.read(s, id);
    expect((await f.base.http.accountGroups(s, id, { method: 'GET' })).status).toBe(403);
    expect((await f.put(s, [])).status).toBe(403);
    expect(await f.state.read(s, id)).toEqual(before);
  },
);
it('rejects foreign and missing accounts uniformly without tenant effects', async () => {
  const a = await f.base.seed(),
    b = await f.base.seed(),
    id = f.base.account(a),
    before = await f.state.read(a, id);
  const body = { expectedAccessConfigVersion: 1, groupIds: [] };
  const foreign = await f.base.http.accountGroups(a, f.base.account(b), { method: 'PUT', body });
  const missing = await f.base.http.accountGroups(a, randomUUID(), { method: 'PUT', body });
  expect([foreign.status, missing.status]).toEqual([404, 404]);
  expect(await f.state.read(a, id)).toEqual(before);
});
it('rejects a mixed foreign group batch atomically', async () => {
  const a = await f.base.seed(),
    b = await f.base.seed(),
    id = f.base.account(a),
    before = await f.state.read(a, id);
  expect((await f.put(a, [f.base.group(a), f.base.group(b)])).status).toBe(404);
  expect(await f.state.read(a, id)).toEqual(before);
});
it.each(['duplicate', 'claims', 'version', 'type'] as const)(
  'rejects strict invalid %s input',
  async (kind) => {
    const s = await f.base.seed(),
      id = f.base.account(s),
      before = await f.state.read(s, id);
    const patch = {
      duplicate: { groupIds: [f.base.group(s), f.base.group(s).toUpperCase()] },
      claims: { tenantId: s.tenantId },
      version: { expectedAccessConfigVersion: 0 },
      type: { expectedAccessConfigVersion: '1' },
    }[kind];
    const r = await f.base.http.accountGroups(s, id, {
      method: 'PUT',
      body: { expectedAccessConfigVersion: 1, groupIds: [], ...patch },
    });
    expect(r.status).toBe(400);
    expect(await f.state.read(s, id)).toEqual(before);
  },
);
it('retains disabled disconnected still-authorized selection without Identity effects', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s);
  await f.base.state.initialSelection(s, [id]);
  await f.base.state.accountState(s, id);
  expect((await f.put(s, s.groupIds)).status).toBe(200);
  const after = await f.state.read(s, id);
  expect(after.account).toMatchObject({
    enabled: false,
    connected: false,
    configVersion: '0',
    generation: '0',
  });
  expect(f.state.user(after, s.targetId)).toMatchObject({
    selected: [id],
    identityVersion: '9007199254740993',
    accessVersion: '11',
  });
  expect(after.identityIntents).toBe(0);
});
it('rejects archived account facts before effects', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s);
  await f.base.state.accountState(s, id, true);
  const before = await f.state.read(s, id);
  expect((await f.put(s, [])).status).toBe(404);
  expect(await f.state.read(s, id)).toEqual(before);
});
it('fails closed without assignment state and never invents version one', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s);
  await f.state.removeAccountState(s, id);
  const before = await f.state.read(s, id);
  expect((await f.base.http.accountGroups(s, id, { method: 'GET' })).status).toBe(503);
  expect((await f.put(s, [])).status).toBe(503);
  expect(await f.state.read(s, id)).toEqual(before);
});
it('retains actual tenant administrator selection with no Identity bump', async () => {
  const s = await f.base.seed({ targetRole: 'tenant_admin' }),
    id = f.base.account(s);
  await f.base.state.initialSelection(s, [id]);
  const before = await f.state.read(s, id);
  expect((await f.put(s, [])).status).toBe(200);
  expect(f.state.user(await f.state.read(s, id), s.targetId)).toEqual(
    f.state.user(before, s.targetId),
  );
});
it('prunes all 129 managers through actual batches and retains administrator', async () => {
  const s = await f.base.seed(),
    id = f.base.account(s);
  const seeded = await f.state.bulkSelectors(s, f.base.group(s), id);
  const before = await f.state.read(s, id);
  await f.base.http.arm(s, 'account-observe');
  expect((await f.put(s, [])).status).toBe(200);
  const after = await f.state.read(s, id);
  for (const userId of seeded.pruned) {
    expect(f.state.user(after, userId)).toMatchObject({
      identityVersion: '9007199254740994',
      accessVersion: '2',
      mode: 'selected',
      selected: [],
    });
  }
  expect(f.state.user(after, seeded.retained)).toEqual(f.state.user(before, seeded.retained));
  expect(after).toMatchObject({
    identityIntents: 129,
    accessIntents: 1,
    audits: 1,
    accessRevision: '2',
    account: { accessVersion: '2' },
  });
  expect(
    f.base.http.events
      .filter((e) => e.type === 'bulk' && e.stage === 'identity')
      .map((e) => e.count),
  ).toEqual([100, 30]);
});
it('preserves positive historical subject/session/message groups', async () => {
  const s = await f.base.seed(),
    history = await f.base.state.initialHistory(s);
  expect((await f.put(s, [])).status).toBe(200);
  expect(await f.base.state.history(s)).toEqual(history);
});
const invalidHeaders: Record<string, string>[] = [
  { 'x-csrf-token': '' },
  { origin: 'https://foreign.invalid' },
  { authorization: 'Bearer forbidden' },
  { cookie: '' },
];
it.each(invalidHeaders)('denies invalid mutation headers %#', async (headers) => {
  const s = await f.base.seed(),
    id = f.base.account(s),
    before = await f.state.read(s, id);
  const r = await f.base.http.accountGroups(s, id, {
    method: 'PUT',
    body: { expectedAccessConfigVersion: 1, groupIds: [] },
    headers,
  });
  expect([401, 403]).toContain(r.status);
  expect(await f.state.read(s, id)).toEqual(before);
});

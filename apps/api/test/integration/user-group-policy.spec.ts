import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { MessageBoxUserGroupPolicyResponse, MessageBoxApiError } from '@app/contracts';
import {
  openUserGroupPolicyFixture,
  paired,
  type UserGroupPolicyFixture,
  type PolicyScenario,
} from '../fixtures/user-group-policy.js';

let fixture: UserGroupPolicyFixture;
beforeEach(async () => {
  fixture = await openUserGroupPolicyFixture();
});
afterEach(async () => {
  await fixture.close();
});

async function rejectUnchanged(
  s: PolicyScenario,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  const before = await fixture.state.read(s);
  const response = await fixture.http.put(s, 'groups', body, headers);
  expect([400, 401, 403, 404, 409]).toContain(response.status);
  expect(await fixture.state.read(s)).toEqual(before);
  return response;
}
it('reads exact decimal and Access versions through real DI without exposing owner private fields or writes', async () => {
  const s = await fixture.seed();
  const before = await fixture.state.read(s);
  const response = await fixture.http.get(s);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const page = MessageBoxUserGroupPolicyResponse.parse(await response.json());
  expect(page).toMatchObject({
    userId: s.targetId,
    identityConfigVersion: '9007199254740993',
    accessConfigVersion: 11,
    accessRevision: 1,
    policy: { mode: 'inherit' },
  });
  expect(Object.keys(page).sort()).toEqual([
    'accessConfigVersion',
    'accessRevision',
    'groupIds',
    'identityConfigVersion',
    'policy',
    'userId',
  ]);
  expect(await fixture.state.read(s)).toEqual(before);
});
it('saves nonempty selected with actual account owner facts and exactly one paired increment and intents', async () => {
  const s = await fixture.seed();
  expect(
    (await fixture.policy(s, { mode: 'selected', accountIds: [fixture.account(s)] })).status,
  ).toBe(200);
  expect(await fixture.state.read(s)).toMatchObject({
    identityVersion: '9007199254740994',
    accessVersion: '12',
    accessRevision: '2',
    membershipRevision: '1',
    credentialRevision: '1',
    authRevision: '1',
    identityIntents: 1,
    accessIntents: 1,
    audits: 1,
    selected: [fixture.account(s)],
  });
});
it('keeps selected empty after reload and supports explicit clearing back to inherit', async () => {
  const s = await fixture.seed();
  expect((await fixture.policy(s, { mode: 'selected', accountIds: [] })).status).toBe(200);
  expect((await fixture.page(s)).policy).toEqual({ mode: 'selected', accountIds: [] });
  expect((await fixture.policy(s, { mode: 'inherit' })).status).toBe(200);
  expect(await fixture.state.read(s)).toMatchObject({
    mode: 'inherit',
    selected: [],
    identityIntents: 2,
    accessIntents: 2,
    audits: 2,
  });
});
it('replaces groups and prunes the last revoked stored selection without changing selected to inherit', async () => {
  const s = await fixture.seed();
  await fixture.state.initialSelection(s, [fixture.account(s)]);
  expect((await fixture.groups(s, [fixture.group(s, 1)])).status).toBe(200);
  expect(await fixture.state.read(s)).toMatchObject({
    groups: [fixture.group(s, 1)],
    mode: 'selected',
    selected: [],
    identityVersion: '9007199254740994',
    accessVersion: '12',
    accessRevision: '2',
  });
});
it('retains an authorized disabled disconnected selection during a real group change', async () => {
  const s = await fixture.seed();
  await fixture.state.initialSelection(s, [fixture.account(s)]);
  await fixture.state.accountState(s, fixture.account(s));
  expect((await fixture.groups(s, s.groupIds)).status).toBe(200);
  expect((await fixture.page(s)).policy).toEqual({
    mode: 'selected',
    accountIds: [fixture.account(s)],
  });
});
it('uses the actual target admin role for stored selection bypass rather than the actor role', async () => {
  const s = await fixture.seed({ targetRole: 'tenant_admin' });
  expect(
    (await fixture.policy(s, { mode: 'selected', accountIds: [fixture.account(s, 1)] })).status,
  ).toBe(200);
  expect((await fixture.page(s)).policy).toEqual({
    mode: 'selected',
    accountIds: [fixture.account(s, 1)],
  });
});
it('rejects a manager target selection outside its groups although the actor is admin', async () => {
  const s = await fixture.seed();
  const before = await fixture.state.read(s);
  expect(
    (await fixture.policy(s, { mode: 'selected', accountIds: [fixture.account(s, 1)] })).status,
  ).toBe(422);
  expect(await fixture.state.read(s)).toEqual(before);
});
it('preserves all versions intents and audit on reordered groups and identical policy no-ops', async () => {
  const s = await fixture.seed();
  expect((await fixture.groups(s, s.groupIds)).status).toBe(200);
  const before = await fixture.state.read(s);
  expect((await fixture.groups(s, [...s.groupIds].reverse())).status).toBe(200);
  expect((await fixture.policy(s, { mode: 'inherit' })).status).toBe(200);
  expect(await fixture.state.read(s)).toEqual(before);
});
it.each(['identity', 'access'] as const)(
  'checks stale %s CAS even for an unchanged group set',
  async (kind) => {
    const s = await fixture.seed();
    const page = await fixture.page(s);
    const versions =
      kind === 'identity'
        ? { ...paired(page), expectedIdentityConfigVersion: '9007199254740992' }
        : { ...paired(page), expectedAccessConfigVersion: 10 };
    const response = await rejectUnchanged(s, { ...versions, groupIds: page.groupIds });
    expect(response.status).toBe(409);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('VERSION_CONFLICT');
  },
);
it('denies a foreign and missing target uniformly while preserving both tenant states', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const beforeA = await fixture.state.read(a);
  const beforeB = await fixture.state.read(b);
  const body = { ...paired(await fixture.page(a)), groupIds: [] };
  const foreign = await fixture.http.put({ ...a, targetId: b.targetId }, 'groups', body);
  const missing = await fixture.http.put({ ...a, targetId: randomUUID() }, 'groups', body);
  expect([foreign.status, missing.status]).toEqual([403, 403]);
  expect(MessageBoxApiError.parse(await foreign.json()).error.code).toBe(
    MessageBoxApiError.parse(await missing.json()).error.code,
  );
  expect(await fixture.state.read(a)).toEqual(beforeA);
  expect(await fixture.state.read(b)).toEqual(beforeB);
});
it('rejects a mixed batch containing a foreign group without any partial assignment', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const body = { ...paired(await fixture.page(a)), groupIds: [fixture.group(a), fixture.group(b)] };
  expect((await rejectUnchanged(a, body)).status).toBe(404);
});
it('treats foreign and missing owning accounts as unavailable before any effects', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const before = await fixture.state.read(a);
  const first = await fixture.policy(a, { mode: 'selected', accountIds: [fixture.account(b)] });
  const second = await fixture.policy(a, { mode: 'selected', accountIds: [randomUUID()] });
  expect([first.status, second.status]).toEqual([503, 503]);
  expect(MessageBoxApiError.parse(await first.json()).error.code).toBe(
    MessageBoxApiError.parse(await second.json()).error.code,
  );
  expect(await fixture.state.read(a)).toEqual(before);
});
it.each(['claims', 'duplicate', 'decimal', 'access-type'] as const)(
  'rejects invalid %s input without effects',
  async (kind) => {
    const s = await fixture.seed();
    const page = await fixture.page(s);
    const bad = {
      claims: { role: 'tenant_admin', tenantId: s.tenantId },
      duplicate: { groupIds: [fixture.group(s), fixture.group(s).toUpperCase()] },
      decimal: { expectedIdentityConfigVersion: '09007199254740993' },
      'access-type': { expectedAccessConfigVersion: '11' },
    }[kind];
    expect((await rejectUnchanged(s, { ...paired(page), groupIds: [], ...bad })).status).toBe(400);
  },
);
const invalidHeaders: Record<string, string>[] = [
  { 'x-csrf-token': '' },
  { origin: 'https://foreign.invalid' },
  { authorization: 'Bearer forbidden' },
  { cookie: '' },
];
it.each(invalidHeaders)('rejects actual invalid mutation headers %#', async (headers) => {
  const s = await fixture.seed();
  const response = await rejectUnchanged(
    s,
    { ...paired(await fixture.page(s)), groupIds: [] },
    headers,
  );
  expect([401, 403]).toContain(response.status);
});
it.each(['manager', 'supervisor'] as const)(
  'denies genuine %s mutation credentials',
  async (actorRole) => {
    const s = await fixture.seed({ actorRole });
    const response = await rejectUnchanged(s, {
      expectedIdentityConfigVersion: '9007199254740993',
      expectedAccessConfigVersion: 11,
      groupIds: [],
    });
    expect(response.status).toBe(403);
  },
);
it('allows ordinary admin to read protected owner policy and denies its mutation', async () => {
  const s = await fixture.seed({ actorOwner: false, targetOwner: true });
  const page = await fixture.page(s);
  expect((await rejectUnchanged(s, { ...paired(page), groupIds: [] })).status).toBe(403);
});
it('allows an eligible owner to change protected owner groups', async () => {
  const s = await fixture.seed({ actorOwner: true, targetOwner: true });
  expect((await fixture.groups(s, [])).status).toBe(200);
  expect((await fixture.page(s)).groupIds).toEqual([]);
});
it('commits own ordinary-admin groups and policy while retaining original final auth checks', async () => {
  const s = fixture.self(await fixture.seed({ actorOwner: false, targetOwner: true }));
  expect((await fixture.groups(s, [fixture.group(s, 1)])).status).toBe(200);
  expect((await fixture.policy(s, { mode: 'selected', accountIds: [] })).status).toBe(200);
  expect(await fixture.state.read(s)).toMatchObject({
    identityVersion: '3',
    accessVersion: '9',
    accessRevision: '3',
    membershipRevision: '1',
    credentialRevision: '1',
    authRevision: '1',
  });
});
it('saves all 129 selected accounts using two real owner batches under T10 only', async () => {
  const s = await fixture.seed({ accounts: 129 });
  expect(await fixture.state.accountSnapshot(s, fixture.account(s))).toEqual({
    config: '0',
    generation: '0',
    enabled: true,
    archived: false,
    connected: null,
  });
  expect((await fixture.policy(s, { mode: 'selected', accountIds: s.accountIds })).status).toBe(
    200,
  );
  expect((await fixture.state.read(s)).selected).toEqual([...s.accountIds].sort());
  const batches = fixture.http.events.filter((event) => event.type === 'bulk');
  expect(batches.map((event) => event.count)).toEqual([100, 29]);
  expect(batches.map((event) => event.ranks)).toEqual([[10], [10]]);
});
it('requires genuine exclusive scope even for empty owner batches and rejects a closed actual scope', async () => {
  const s = await fixture.seed();
  expect(await fixture.http.probe(s, 'exclusive', [])).toMatchObject({ status: 'found', count: 0 });
  expect(await fixture.http.probe(s, 'shared', [])).toMatchObject({ status: 'rejected' });
  expect(await fixture.http.probe(s, 'closed', [])).toMatchObject({ status: 'rejected' });
  expect(await fixture.http.probe(s, 'exclusive', [])).toMatchObject({ status: 'found', count: 0 });
});

it('keeps positive current subject and session/message historical groups unchanged after grants mutate', async () => {
  const s = await fixture.seed();
  const history = await fixture.state.initialHistory(s);
  expect(history).toEqual({
    current: fixture.group(s, 1),
    session: fixture.group(s),
    message: fixture.group(s),
  });
  expect((await fixture.groups(s, [])).status).toBe(200);
  expect((await fixture.policy(s, { mode: 'selected', accountIds: [] })).status).toBe(200);
  expect(await fixture.state.history(s)).toEqual(history);
});

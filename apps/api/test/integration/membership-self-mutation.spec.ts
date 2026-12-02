import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxMembershipResponse } from '@app/contracts';
import {
  openMembershipHttpFixture,
  loginMember,
  otherOwner,
  updateSelf,
  restoreSelf,
  persistedSelf,
  loggedInMember,
  compiledSelfClosure,
  type MembershipHttpFixture,
} from '../fixtures/membership-self-mutation.js';
let fixture: MembershipHttpFixture;
let before: Record<string, string>;
const closureRoot = '.cache/messagebox-v4/MB4-025/m2-compiled-' + randomUUID();
beforeAll(async () => {
  await mkdir(closureRoot);
  before = await compiledSelfClosure();
  await writeFile(closureRoot + '/before.json', JSON.stringify(before));
  fixture = await openMembershipHttpFixture();
});
afterAll(async () => {
  await fixture.close();
  const after = await compiledSelfClosure();
  await writeFile(closureRoot + '/after.json', JSON.stringify(after));
  expect(after).toEqual(before);
});
it('commits own password change through compiled root and expires only the old session', async () => {
  const s = await fixture.seed();
  const response = await updateSelf(fixture, s, { password: 'new-self-synthetic-password' });
  expect(response.status).toBe(200);
  expect(MessageBoxMembershipResponse.parse(await response.clone().json()).configVersion).toBe('2');
  expect(response.headers.getSetCookie()).toEqual([
    'mb_session=; Path=/api/v1; HttpOnly; SameSite=Lax; Secure; Max-Age=0',
  ]);
  expect(await response.text()).not.toContain('new-self-synthetic-password');
  expect(await persistedSelf(fixture, s)).toMatchObject({
    config: '2',
    credential: '2',
    auth: '2',
    revoked: true,
    sessionVersion: '2',
    intents: 1,
    audit: 1,
  });
  expect((await restoreSelf(fixture, s)).status).toBe(401);
  expect(
    (await loginMember(fixture, s, { userId: s.actorId, password: 'synthetic-access-password' }))
      .status,
  ).toBe(401);
  expect(
    (await loginMember(fixture, s, { userId: s.actorId, password: 'new-self-synthetic-password' }))
      .status,
  ).toBe(200);
});
it('keeps a current session and cookie after a committed name-only self edit', async () => {
  const s = await fixture.seed();
  const response = await updateSelf(fixture, s, { name: 'Own displayed name' });
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(await persistedSelf(fixture, s)).toMatchObject({
    name: 'Own displayed name',
    config: '2',
    credential: '1',
    auth: '1',
    membership: '1',
    revoked: false,
    sessionVersion: '1',
    intents: 1,
    audit: 1,
  });
  expect((await restoreSelf(fixture, s)).status).toBe(200);
});
it('commits self disable only with another eligible owner and invalidates the old session', async () => {
  const s = await fixture.seed();
  const response = await updateSelf(fixture, s, { enabled: false });
  expect(response.status).toBe(200);
  expect(MessageBoxMembershipResponse.parse(await response.json()).enabled).toBe(false);
  expect(response.headers.getSetCookie()).toHaveLength(1);
  expect(await persistedSelf(fixture, s)).toMatchObject({
    enabled: false,
    revoked: true,
    config: '2',
    membership: '2',
    auth: '2',
  });
  expect((await restoreSelf(fixture, s)).status).toBe(401);
});
it('rejects sole-owner disable without credential revision audit or cookie changes', async () => {
  const s = await fixture.seed({ targetOwner: false });
  const beforeState = await persistedSelf(fixture, s);
  const response = await updateSelf(fixture, s, { enabled: false });
  expect(response.status).toBe(409);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(await persistedSelf(fixture, s)).toEqual(beforeState);
  expect((await restoreSelf(fixture, s)).status).toBe(200);
});
it('serializes two actual owners self disabling so one eligible owner persists', async () => {
  const s = await fixture.seed();
  const second = await otherOwner(fixture, s);
  const responses = await Promise.all([
    updateSelf(fixture, s, { enabled: false }),
    updateSelf(fixture, second, { enabled: false }),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  const owners = await fixture.access.database.admin.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM identity.memberships m JOIN identity.users u ON u.tenant_id=m.tenant_id AND u.id=m.user_id WHERE m.tenant_id=$1 AND m.has_owner_grant AND m.enabled AND u.enabled AND m.role='tenant_admin'",
    [s.tenantId],
  );
  expect(owners.rows).toEqual([{ count: 1 }]);
});
it('allows only one concurrent self credential change from one original version', async () => {
  const s = await fixture.seed();
  const responses = await Promise.all([
    updateSelf(fixture, s, { password: 'self-race-first-password' }),
    updateSelf(fixture, s, { password: 'self-race-second-password' }),
  ]);
  expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
  expect(responses.filter((r) => r.status >= 400)).toHaveLength(1);
  expect(await persistedSelf(fixture, s)).toMatchObject({
    config: '2',
    credential: '2',
    auth: '2',
    intents: 1,
    audit: 1,
  });
});
it.each([
  { name: 'wrong csrf', header: 'x-csrf-token', value: 'X'.repeat(43) },
  { name: 'authorization', header: 'authorization', value: 'Bearer denied' },
  { name: 'wrong origin', header: 'origin', value: 'https://foreign.example.invalid' },
])('rejects $name without self effects or speculative cookie expiry', async ({ header, value }) => {
  const s = await fixture.seed();
  const beforeState = await persistedSelf(fixture, s);
  const response = await updateSelf(
    fixture,
    s,
    { password: 'self-denied-password' },
    { ...fixture.headers(s), [header]: value },
  );
  expect(response.status).toBe(403);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(await persistedSelf(fixture, s)).toEqual(beforeState);
});
it('rejects a duplicate cookie rather than selecting an authority value', async () => {
  const s = await fixture.seed();
  const response = await updateSelf(
    fixture,
    s,
    { name: 'Denied' },
    {
      ...fixture.headers(s),
      cookie: s.cookie + '; ' + s.cookie,
    },
  );
  expect(response.status).toBe(403);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(await persistedSelf(fixture, s)).toMatchObject({ config: '1', intents: 0 });
});
it('rejects a manager self request before any identity change', async () => {
  const s = await fixture.seed({ role: 'manager', actorOwner: false });
  const response = await updateSelf(fixture, s, { name: 'Escalation' });
  expect(response.status).toBe(403);
  expect(await persistedSelf(fixture, s)).toMatchObject({ config: '1', intents: 0, audit: 0 });
});
it('denies stale name-only replay while keeping the authoritative session usable', async () => {
  const s = await fixture.seed();
  expect((await updateSelf(fixture, s, { name: 'First' })).status).toBe(200);
  const state = await persistedSelf(fixture, s);
  const replay = await updateSelf(fixture, s, { name: 'Replay' });
  expect(replay.status).toBe(409);
  expect(replay.headers.getSetCookie()).toEqual([]);
  expect(await persistedSelf(fixture, s)).toEqual(state);
  expect((await restoreSelf(fixture, s)).status).toBe(200);
});

it('revokes a nonowner administrators session on an actual self role change', async () => {
  const s = await fixture.seed({ actorOwner: false });
  const response = await updateSelf(fixture, s, { role: 'manager' });
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toHaveLength(1);
  expect(await persistedSelf(fixture, s)).toMatchObject({
    role: 'manager',
    config: '2',
    credential: '1',
    membership: '2',
    auth: '1',
    revoked: true,
  });
  expect((await restoreSelf(fixture, s)).status).toBe(401);
});

it('logs an actually created additional administrator in and authorizes its own name edit', async () => {
  const owner = await fixture.seed();
  const email = randomUUID() + '@example.invalid';
  const password = 'actual-created-admin-password';
  const created = await fetch(fixture.endpoint, {
    method: 'POST',
    headers: fixture.headers(owner),
    body: JSON.stringify({
      email,
      password,
      name: 'Created administrator',
      role: 'tenant_admin',
      groupIds: [],
      policy: { mode: 'selected', accountIds: [] },
    }),
  });
  expect(created.status).toBe(201);
  const member = MessageBoxMembershipResponse.parse(await created.json());
  expect(member.hasOwnerGrant).toBe(false);
  const current = await loggedInMember(fixture, owner, { userId: member.id, email, password });
  const response = await updateSelf(fixture, current, { name: 'Created admin own name' });
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(MessageBoxMembershipResponse.parse(await response.json())).toMatchObject({
    id: member.id,
    email,
    name: 'Created admin own name',
    configVersion: '2',
  });
  expect((await restoreSelf(fixture, current)).status).toBe(200);
});

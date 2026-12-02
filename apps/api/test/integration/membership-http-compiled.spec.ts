import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MessageBoxMembershipResponse,
  MessageBoxMembershipDirectoryResponse,
} from '@app/contracts';
import {
  openMembershipHttpFixture,
  type MembershipHttpFixture,
  type MembershipHttpScenario,
} from '../fixtures/membership-http.js';
let fixture: MembershipHttpFixture;
beforeAll(async () => {
  fixture = await openMembershipHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
function create(s: MembershipHttpScenario, patch: Record<string, unknown> = {}) {
  return fetch(fixture.endpoint, {
    method: 'POST',
    headers: fixture.headers(s),
    body: JSON.stringify({
      email: randomUUID() + '@example.invalid',
      name: 'New staff',
      role: 'manager',
      password: 'abcdefghijkl',
      groupIds: [],
      policy: { mode: 'selected', accountIds: [] },
      ...patch,
    }),
  });
}
function update(s: MembershipHttpScenario, id: string, patch: Record<string, unknown> = {}) {
  return fetch(fixture.endpoint + '/' + id, {
    method: 'PATCH',
    headers: fixture.headers(s),
    body: JSON.stringify({ expectedConfigVersion: '1', name: 'Updated staff', ...patch }),
  });
}
async function state(s: MembershipHttpScenario) {
  const result = await fixture.access.database.admin.query<Record<string, unknown>>(
    'SELECT u.id,u.name,u.enabled,m.role,m.config_version,m.membership_revision,m.auth_revision,c.credential_revision,c.encoded_hash FROM identity.users u JOIN identity.memberships m ON m.user_id=u.id JOIN identity.password_credentials c ON c.user_id=u.id WHERE u.tenant_id=$1 ORDER BY u.id',
    [s.tenantId],
  );
  return result.rows;
}
it.each(['manager', 'supervisor', 'tenant_admin'])(
  'owner creates %s via compiled root and real password login',
  async (role) => {
    const s = await fixture.seed();
    const response = await create(s, { role });
    expect(response.status).toBe(201);
    const member = MessageBoxMembershipResponse.parse(await response.json());
    expect(member.role).toBe(role);
    const page = MessageBoxMembershipDirectoryResponse.parse(
      await (await fetch(fixture.endpoint, { headers: fixture.headers(s) })).json(),
    );
    expect(page.items).toContainEqual(member);
    const policy = await fixture.access.database.admin.query(
      'SELECT mode FROM access.user_send_policies WHERE tenant_id=$1 AND user_id=$2',
      [s.tenantId, member.id],
    );
    expect(policy.rows).toEqual([{ mode: 'selected' }]);
  },
);
it('nonowner tenant admin creates staff without owner grant', async () => {
  const response = await create(await fixture.seed({ actorOwner: false }));
  expect(response.status).toBe(201);
  expect(MessageBoxMembershipResponse.parse(await response.json()).hasOwnerGrant).toBe(false);
});
it.each([
  { password: 'abcdefghijk' },
  { email: '' },
  { role: 'platform_admin' },
  { company_id: randomUUID() },
  { groupIds: [randomUUID()] },
])('rejects invalid create input without partial persistence %j', async (patch) => {
  const s = await fixture.seed();
  const before = await state(s);
  expect((await create(s, patch)).status).toBeGreaterThanOrEqual(400);
  expect(await state(s)).toEqual(before);
});
it('rejects real manager and supervisor access without mutation', async () => {
  const s = await fixture.seed({ role: 'manager', actorOwner: false });
  expect((await create(s)).status).toBe(403);
  await fixture.access.database.admin.query(
    "UPDATE identity.memberships SET role='supervisor' WHERE user_id=$1",
    [s.actorId],
  );
  expect((await create(s)).status).toBe(403);
});
it('rejects foreign target and immutable email update without disclosure', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const before = await state(b);
  const response = await update(a, b.targetId);
  expect(response.status).toBe(403);
  expect(await response.text()).not.toContain('configVersion');
  expect(await state(b)).toEqual(before);
  expect((await update(a, a.targetId, { email: 'new@example.invalid' })).status).toBe(400);
});
it('rejects anonymous and wrong CSRF requests', async () => {
  const s = await fixture.seed();
  expect(
    (
      await fetch(fixture.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      })
    ).status,
  ).toBe(400);
  const response = await fetch(fixture.endpoint + '/' + s.targetId, {
    method: 'PATCH',
    headers: { ...fixture.headers(s), 'x-csrf-token': 'wrong' },
    body: JSON.stringify({ expectedConfigVersion: '1', name: 'No' }),
  });
  expect(response.status).toBe(403);
});
it('serializes competing config updates and preserves loser credential revisions', async () => {
  const s = await fixture.seed();
  const results = await Promise.all([
    update(s, s.targetId, { password: 'new-password-one' }),
    update(s, s.targetId, { password: 'new-password-two' }),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const result = await fixture.access.database.admin.query(
    'SELECT config_version,credential_revision,auth_revision FROM identity.memberships m JOIN identity.password_credentials c USING(tenant_id,user_id) WHERE m.user_id=$1',
    [s.targetId],
  );
  expect(result.rows).toEqual([
    { config_version: '2', credential_revision: '2', auth_revision: '2' },
  ]);
});
it('prevents last-owner block and demotion while preserving state', async () => {
  const s = await fixture.seed({ targetOwner: false });
  const before = await state(s);
  expect((await update(s, s.actorId, { enabled: false })).status).toBe(409);
  expect((await update(s, s.actorId, { role: 'manager' })).status).toBe(403);
  expect(await state(s)).toEqual(before);
});
it('rejects duplicate normalized-email retry without duplicate or secret disclosure', async () => {
  const s = await fixture.seed();
  const email = randomUUID() + '@example.invalid';
  expect((await create(s, { email })).status).toBe(201);
  const before = await state(s);
  const retry = await create(s, { email: email.toUpperCase() });
  expect(retry.status).toBe(409);
  expect(await retry.text()).not.toContain('abcdefghijkl');
  expect(await state(s)).toEqual(before);
});
it('stale committed update retry does not replay a password mutation', async () => {
  const s = await fixture.seed();
  expect((await update(s, s.targetId, { password: 'new-password-first' })).status).toBe(200);
  const before = await state(s);
  expect((await update(s, s.targetId, { password: 'new-password-second' })).status).toBe(409);
  expect(await state(s)).toEqual(before);
});
it('denies a revoked actor and suspended workspace before mutation', async () => {
  const s = await fixture.seed({ actorOwner: false });
  const before = await state(s);
  await fixture.access.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect((await update(s, s.targetId)).status).toBe(401);
  expect(await state(s)).toEqual(before);
  const suspended = await fixture.seed();
  await fixture.access.database.admin.query(
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
    [suspended.tenantId],
  );
  expect((await create(suspended)).status).toBe(404);
});
it('rolls back identity and intent when selected-account owner facts are unavailable', async () => {
  const s = await fixture.seed();
  const before = await state(s);
  const response = await create(s, { policy: { mode: 'selected', accountIds: [randomUUID()] } });
  expect(response.status).toBeGreaterThanOrEqual(400);
  expect(await state(s)).toEqual(before);
  const intents = await fixture.access.database.admin.query(
    'SELECT count(*)::int AS count FROM identity.change_intents WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect(intents.rows).toEqual([{ count: 0 }]);
});

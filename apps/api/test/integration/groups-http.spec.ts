import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxGroupResponse, MessageBoxApiError } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import {
  openProvisioningHttpFixture,
  type ProvisioningHttpFixture,
} from '../fixtures/platform-provisioning.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';

let fixture: AccessFixture;
let http: ProvisioningHttpFixture;
let endpoint: string;
const tenants: string[] = [];
beforeAll(async () => {
  fixture = await openAccessFixture();
  http = await openProvisioningHttpFixture();
  endpoint = new URL('/api/v1/groups', http.endpoint).href;
});
afterAll(async () => {
  await http.close();
  await fixture.database.admin.query('DELETE FROM audit.events WHERE tenant_id=ANY($1::uuid[])', [
    tenants,
  ]);
  await fixture.database.admin.query(
    'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.database.admin.query('DELETE FROM access.groups WHERE tenant_id=ANY($1::uuid[])', [
    tenants,
  ]);
  await fixture.close();
});
async function seed(role: 'tenant_admin' | 'manager' | 'supervisor' = 'tenant_admin') {
  const scenario = await fixture.seed({
    role: role === 'supervisor' ? 'manager' : role,
    actorOwner: false,
  });
  tenants.push(scenario.tenantId);
  if (role === 'supervisor')
    await fixture.database.admin.query(
      "UPDATE identity.memberships SET role='supervisor' WHERE tenant_id=$1 AND user_id=$2",
      [scenario.tenantId, scenario.actorId],
    );
  const csrf = deriveLocalSessionCsrf(scenario.cookie);
  await fixture.database.admin.query(
    'UPDATE identity.local_auth_sessions SET csrf_hash=$2 WHERE id=$1',
    [scenario.sessionId, hashLocalCsrf(csrf)],
  );
  return { ...scenario, csrf };
}
type Scenario = Awaited<ReturnType<typeof seed>>;
function headers(scenario: Scenario): Record<string, string> {
  return {
    'content-type': 'application/json',
    cookie: 'mb_session=' + scenario.cookie,
    origin: 'https://provisioning.example.invalid',
    'x-csrf-token': scenario.csrf,
  };
}
function post(
  scenario: Scenario,
  body: unknown = { name: 'Support' },
  override: Record<string, string | undefined> = {},
) {
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      ...headers(scenario),
      ...Object.fromEntries(
        Object.entries(override).filter(
          (entry): entry is [string, string] => entry[1] !== undefined,
        ),
      ),
    },
    body: JSON.stringify(body),
  });
}
function patch(scenario: Scenario, id: string, name: string, expectedVersion = 1) {
  return fetch(endpoint + '/' + id, {
    method: 'PATCH',
    headers: headers(scenario),
    body: JSON.stringify({ name, expectedVersion }),
  });
}
async function create(scenario: Scenario) {
  const reply = await post(scenario);
  expect(reply.status).toBe(201);
  return MessageBoxGroupResponse.parse(await reply.json());
}
async function counts(scenario: Scenario) {
  const result = await fixture.database.admin.query<{
    groups: number;
    intents: number;
    audits: number;
    revision: number;
  }>(
    'SELECT (SELECT count(*)::int FROM access.groups WHERE tenant_id=$1) AS groups, (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS intents, (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audits, access_revision::int AS revision FROM access.authority_revisions WHERE tenant_id=$1',
    [scenario.tenantId],
  );
  return result.rows[0];
}
it('creates, lists and renames through compiled production DI with tenant isolation and atomic intents/audit', async () => {
  const a = await seed();
  const b = await seed();
  const group = await create(a);
  await create(b);
  const renamed = await patch(a, group.id, 'Sales');
  expect(renamed.status).toBe(200);
  expect(MessageBoxGroupResponse.parse(await renamed.json())).toEqual({
    ...group,
    name: 'Sales',
    configVersion: 2,
  });
  const list = await fetch(endpoint, { headers: { cookie: headers(a)['cookie'] ?? '' } });
  expect(list.status).toBe(200);
  expect(list.headers.get('cache-control')).toBe('no-store');
  expect(await list.json()).toEqual([{ ...group, name: 'Sales', configVersion: 2 }]);
  expect(await counts(a)).toEqual({ groups: 1, intents: 2, audits: 2, revision: 1 });
});
it('preserves no-op versions and rejects stale CAS without extra intents or audit', async () => {
  const a = await seed();
  const group = await create(a);
  expect((await patch(a, group.id, 'Support')).status).toBe(200);
  expect((await patch(a, group.id, 'Changed')).status).toBe(200);
  const stale = await patch(a, group.id, 'Stale');
  expect(stale.status).toBe(409);
  expect(MessageBoxApiError.parse(await stale.json()).error.code).toBe('VERSION_CONFLICT');
  expect(await counts(a)).toEqual({ groups: 1, intents: 2, audits: 2, revision: 1 });
});
it('permits exactly one concurrent rename for one expected version', async () => {
  const a = await seed();
  const group = await create(a);
  const replies = await Promise.all([patch(a, group.id, 'One'), patch(a, group.id, 'Two')]);
  expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
  const list = await fetch(endpoint, { headers: headers(a) });
  expect(MessageBoxGroupResponse.array().parse(await list.json())[0]?.configVersion).toBe(2);
  expect(await counts(a)).toEqual({ groups: 1, intents: 2, audits: 2, revision: 1 });
});
it.each(['manager', 'supervisor'] as const)(
  'denies %s despite genuine cookie and CSRF',
  async (role) => {
    const a = await seed(role);
    expect((await post(a)).status).toBe(403);
    expect((await fetch(endpoint, { headers: headers(a) })).status).toBe(403);
    expect(await counts(a)).toEqual({ groups: 0, intents: 0, audits: 0, revision: 1 });
  },
);
it.each([
  { 'x-csrf-token': '' },
  { origin: 'https://foreign.example.invalid' },
  { authorization: 'Bearer synthetic' },
  { cookie: '' },
])('rejects invalid mutation credentials %# before writes', async (override) => {
  const a = await seed();
  const reply = await post(a, { name: 'Denied' }, override);
  expect([401, 403]).toContain(reply.status);
  expect(await counts(a)).toEqual({ groups: 0, intents: 0, audits: 0, revision: 1 });
});
it('rejects browser tenant and role claims and invalid path without side effects', async () => {
  const a = await seed();
  expect(
    (await post(a, { name: 'Denied', tenantId: a.tenantId, role: 'tenant_admin' })).status,
  ).toBe(400);
  expect((await patch(a, 'invalid', 'Denied')).status).toBe(400);
  expect(await counts(a)).toEqual({ groups: 0, intents: 0, audits: 0, revision: 1 });
});
it('conceals foreign group state behind the same unavailable code as a missing ID', async () => {
  const a = await seed();
  const b = await seed();
  const group = await create(b);
  const foreign = await patch(a, group.id, 'Denied');
  const missing = await patch(a, '11111111-1111-4111-8111-111111111111', 'Denied');
  expect(foreign.status).toBe(404);
  expect(missing.status).toBe(404);
  expect(MessageBoxApiError.parse(await foreign.json()).error.code).toBe('RESOURCE_UNAVAILABLE');
  expect(MessageBoxApiError.parse(await missing.json()).error.code).toBe('RESOURCE_UNAVAILABLE');
  expect(await counts(a)).toEqual({ groups: 0, intents: 0, audits: 0, revision: 1 });
  expect(await counts(b)).toEqual({ groups: 1, intents: 1, audits: 1, revision: 1 });
});
it('rejects a revoked actor session before the next protected read or mutation', async () => {
  const a = await seed();
  await create(a);
  await fixture.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE id=$1',
    [a.sessionId],
  );
  expect([401, 403]).toContain((await post(a)).status);
  expect([401, 403]).toContain((await fetch(endpoint, { headers: headers(a) })).status);
  expect(await counts(a)).toEqual({ groups: 1, intents: 1, audits: 1, revision: 1 });
});

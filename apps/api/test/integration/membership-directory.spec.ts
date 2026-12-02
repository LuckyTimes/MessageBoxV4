import { beforeAll, afterAll, expect, it } from 'vitest';
import { MessageBoxMembershipDirectoryResponse } from '@app/contracts';
import {
  openMembershipHttpFixture,
  type MembershipHttpFixture,
  type MembershipHttpScenario,
} from '../fixtures/membership-http.js';
import { DrizzleMembershipDirectory } from '../../src/modules/identity/infrastructure/persistence/membership-directory.adapter.js';
import { ListMembershipsQuery } from '../../src/modules/administration/application/list-memberships.use-case.js';
import { MembershipDirectoryFacade } from '../../src/modules/identity/application/membership-directory.facade.js';
let fixture: MembershipHttpFixture;
beforeAll(async () => {
  fixture = await openMembershipHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
function get(scenario: MembershipHttpScenario, query = '') {
  return fetch(fixture.endpoint + query, { headers: fixture.headers(scenario) });
}
it('returns explicitly authorized safe directory fields to a current owner', async () => {
  const scenario = await fixture.seed();
  const response = await get(scenario);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const page = MessageBoxMembershipDirectoryResponse.parse(await response.json());
  expect(page.items.map((item) => item.id).sort()).toEqual(
    [scenario.actorId, scenario.targetId].sort(),
  );
  expect(page.items[0]).toEqual(
    expect.objectContaining({ configVersion: '1', role: 'tenant_admin' }),
  );
  expect(page.items.map((item) => item.email).sort()).toEqual(
    [scenario.actorId + '@example.invalid', scenario.targetId + '@example.invalid'].sort(),
  );
  expect(page.nextAfterUserId).toBeNull();
});
it('allows a nonowner tenant administrator directory access', async () => {
  expect((await get(await fixture.seed({ actorOwner: false }))).status).toBe(200);
});
it('paginates all records in stable userId order without duplication', async () => {
  const scenario = await fixture.seed();
  const first = MessageBoxMembershipDirectoryResponse.parse(
    await (await get(scenario, '?limit=1')).json(),
  );
  if (!first.nextAfterUserId) throw new Error('Missing next cursor');
  const second = MessageBoxMembershipDirectoryResponse.parse(
    await (await get(scenario, '?limit=1&afterUserId=' + first.nextAfterUserId)).json(),
  );
  expect([...first.items, ...second.items].map((item) => item.id)).toEqual(
    [scenario.actorId, scenario.targetId].sort(),
  );
  expect(first.nextAfterUserId).toBe(first.items[0]?.id);
  expect(second.nextAfterUserId).toBeNull();
});
it('does not turn a foreign cursor into authority or reveal foreign metadata', async () => {
  const a = await fixture.seed();
  const b = await fixture.seed();
  const page = MessageBoxMembershipDirectoryResponse.parse(
    await (await get(a, '?afterUserId=' + b.actorId)).json(),
  );
  expect(page.items.map((item) => item.id)).toEqual(
    [a.actorId, a.targetId].sort().filter((id) => id > b.actorId),
  );
  expect(JSON.stringify(page)).not.toContain(b.actorId + '@example.invalid');
});
it.each([
  '?limit=0',
  '?limit=101',
  '?limit=-1',
  '?limit=1.5',
  '?limit=1&limit=2',
  '?afterUserId=no',
  '?tenantId=foreign',
])('rejects invalid directory query %s', async (query) => {
  expect((await get(await fixture.seed(), query)).status).toBe(400);
});
it('rejects an unauthenticated directory request', async () => {
  expect((await fetch(fixture.endpoint)).status).toBe(401);
});
it('rejects manager role even with a genuine active cookie', async () => {
  expect((await get(await fixture.seed({ role: 'manager', actorOwner: false }))).status).toBe(403);
});
it('rejects a role revoked after login', async () => {
  const scenario = await fixture.seed({ actorOwner: false });
  await fixture.access.database.admin.query(
    "UPDATE identity.memberships SET role='supervisor',membership_revision=membership_revision+1 WHERE user_id=$1",
    [scenario.actorId],
  );
  expect((await get(scenario)).status).toBe(401);
});
it('rejects a suspended workspace after login', async () => {
  const scenario = await fixture.seed();
  await fixture.access.database.admin.query(
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
    [scenario.tenantId],
  );
  expect((await get(scenario)).status).toBe(404);
});
it('includes disabled records without reading credential hashes', async () => {
  const scenario = await fixture.seed();
  await fixture.access.database.admin.query('UPDATE identity.users SET enabled=false WHERE id=$1', [
    scenario.targetId,
  ]);
  await fixture.access.database.admin.query(
    'DELETE FROM identity.password_credentials WHERE user_id=$1',
    [scenario.targetId],
  );
  const page = MessageBoxMembershipDirectoryResponse.parse(await (await get(scenario)).json());
  expect(page.items.find((item) => item.id === scenario.targetId)?.enabled).toBe(false);
});
it('rejects forged proof in an otherwise valid admitted scope', async () => {
  const scenario = await fixture.access.seed();
  const service = new ListMembershipsQuery(
    fixture.access.services.facade,
    new DrizzleMembershipDirectory(
      fixture.access.services.database,
      fixture.access.services.runner,
    ),
  );
  await expect(
    fixture.access.run(scenario, 'shared', (scope) => service.execute(scope, {}, { limit: 50 })),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});
it('revalidates current authorization after directory I/O before returning data', async () => {
  const scenario = await fixture.access.seed({ actorOwner: false });
  class RevokingDirectory extends MembershipDirectoryFacade {
    async list() {
      await fixture.access.database.admin.query(
        "UPDATE identity.memberships SET role='manager',membership_revision=membership_revision+1 WHERE user_id=$1",
        [scenario.actorId],
      );
      return { items: [], nextAfterUserId: null };
    }
  }
  const service = new ListMembershipsQuery(fixture.access.services.facade, new RevokingDirectory());
  await expect(
    fixture.access.run(scenario, 'shared', (scope, proof) =>
      service.execute(scope, proof, { limit: 50 }),
    ),
  ).rejects.toBeDefined();
});

it('uses default50 and max100 pages without silently truncating a larger directory', async () => {
  const scenario = await fixture.seed();
  await fixture.access.database.admin.query(
    "WITH inserted AS (INSERT INTO identity.users(id,tenant_id,email,name,enabled) SELECT gen_random_uuid(),$1,gen_random_uuid()::text || '@example.invalid','Directory fixture',true FROM generate_series(1,103) RETURNING id) INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) SELECT gen_random_uuid(),$1,id,'manager',true,false,1,1,1 FROM inserted",
    [scenario.tenantId],
  );
  const normal = MessageBoxMembershipDirectoryResponse.parse(await (await get(scenario)).json());
  expect(normal.items).toHaveLength(50);
  const maximum = MessageBoxMembershipDirectoryResponse.parse(
    await (await get(scenario, '?limit=100')).json(),
  );
  expect(maximum.items).toHaveLength(100);
  if (!maximum.nextAfterUserId) throw new Error('Missing next cursor');
  const rest = MessageBoxMembershipDirectoryResponse.parse(
    await (await get(scenario, '?limit=100&afterUserId=' + maximum.nextAfterUserId)).json(),
  );
  expect(rest.items).toHaveLength(5);
  expect(new Set([...maximum.items, ...rest.items].map((item) => item.id)).size).toBe(105);
  expect(rest.nextAfterUserId).toBeNull();
});

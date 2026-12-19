import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TenantAdminOverviewFixture } from '../fixtures/tenant-admin-overview.js';
import { openTenantAuditHttp } from '../fixtures/tenant-admin-http.js';

describe('Read-only tenant overview through real compiled composition', () => {
  let fixture: TenantAdminOverviewFixture;
  beforeAll(async () => {
    fixture = new TenantAdminOverviewFixture(await openTenantAuditHttp());
  });
  afterAll(async () => {
    await fixture.close();
    expect(fixture.http.exits).toEqual([{ code: 0, signal: null }]);
  });

  it('projects own users, catalog, stored policy and independent versions', async () => {
    const own = await fixture.seed();
    const foreign = await fixture.seed();
    const page = await fixture.page(own.subject);
    const actor = page.items.find((item) => item.id === own.subject.actorId);
    const target = page.items.find((item) => item.id === own.subject.targetId);

    expect(page.items.map((item) => item.id).sort()).toEqual(
      [own.subject.actorId, own.subject.targetId].sort(),
    );
    expect(actor).toMatchObject({
      configVersion: '1',
      accessConfigVersion: 7,
      accessRevision: 13,
      groupIds: [own.groupId],
      policy: { mode: 'selected', accountIds: [] },
    });
    expect(target).toMatchObject({
      configVersion: '9007199254740993',
      accessConfigVersion: 11,
      accessRevision: 13,
      groupIds: [own.groupId],
      policy: { mode: 'inherit' },
      hasOwnerGrant: true,
    });
    expect(page.groups).toEqual([{ id: own.groupId, name: 'Own group', configVersion: 3 }]);
    expect(JSON.stringify(page)).not.toContain(foreign.subject.tenantId);
    expect(JSON.stringify(page)).not.toContain(foreign.subject.actorId);
    expect(JSON.stringify(page)).not.toContain(foreign.groupId);
  });

  it('allows an ordinary admin to read the protected owner projection', async () => {
    const own = await fixture.seed(false);
    const page = await fixture.page(own.subject);
    const owner = page.items.find((item) => item.id === own.subject.targetId);

    expect(owner).toMatchObject({
      hasOwnerGrant: true,
      role: 'tenant_admin',
      configVersion: '9007199254740993',
      accessConfigVersion: 11,
      policy: { mode: 'inherit' },
    });
  });

  it('pages the own directory without duplicates or foreign cursor lookups', async () => {
    const own = await fixture.seed();
    const foreign = await fixture.seed();
    const first = await fixture.page(own.subject, '?limit=1');
    const second = await fixture.page(
      own.subject,
      '?limit=1&afterUserId=' + fixture.requiredBoundary(first.nextAfterUserId),
    );
    const foreignBoundary = await fixture.page(
      own.subject,
      '?afterUserId=' + foreign.subject.actorId,
    );

    expect(first.nextAfterUserId).toBe(first.items[0]?.id);
    expect(first.items.concat(second.items).map((item) => item.id)).toEqual(
      [own.subject.actorId, own.subject.targetId].sort(),
    );
    expect(second.nextAfterUserId).toBeNull();
    expect(foreignBoundary.items.map((item) => item.id)).not.toContain(foreign.subject.actorId);
    expect(foreignBoundary.groups).toEqual(first.groups);
  });

  it('keeps a valid empty page and empty groups distinct from missing policy', async () => {
    const own = await fixture.seed(true, false);
    const initial = await fixture.page(own.subject);
    const last = initial.items.at(-1)?.id;
    const empty = await fixture.page(own.subject, '?afterUserId=' + fixture.requiredBoundary(last));
    await fixture.removeTargetPolicy(own.subject);
    const missing = await fixture.read(own.subject);

    expect(empty).toEqual({ items: [], nextAfterUserId: null, groups: [] });
    expect(missing.status).toBe(403);
    expect(await missing.json()).toMatchObject({ error: { code: 'ACCESS_DENIED' } });
  });

  it('exposes no credential, platform knob or invented aggregate version', async () => {
    const own = await fixture.seed();
    const hash = await fixture.storedHash(own.subject);
    const page = await fixture.page(own.subject);

    expect(Object.keys(page).sort()).toEqual(['groups', 'items', 'nextAfterUserId']);
    expect(Object.keys(page.items[0] ?? {}).sort()).toEqual([
      'accessConfigVersion',
      'accessRevision',
      'configVersion',
      'email',
      'enabled',
      'groupIds',
      'hasOwnerGrant',
      'id',
      'name',
      'policy',
      'role',
    ]);
    expect(JSON.stringify(page)).not.toContain(hash);
    expect(JSON.stringify(page)).not.toContain('synthetic-access-password');
    expect(JSON.stringify(page)).not.toContain('listCursorKey');
    expect(JSON.stringify(page)).not.toContain('endpoint');
    expect(JSON.stringify(page)).not.toContain('tunnel');
  });

  it('does not mutate membership, groups, policy, authority, audit or intents', async () => {
    const own = await fixture.seed();
    const before = await fixture.state(own.subject);
    await fixture.page(own.subject);
    await fixture.page(own.subject);
    const after = await fixture.state(own.subject);

    expect(after).toEqual(before);
    expect(after).toMatchObject({
      revision: '13',
      identity_intents: '0',
      access_intents: '0',
      audit: '0',
    });
  });

  it('reflects a new real025 edit and real028 catalog change', async () => {
    const own = await fixture.seed();
    await fixture.editTarget(own.subject);
    const group = await fixture.createAndRenameGroup(own.subject);
    const page = await fixture.page(own.subject);
    const target = page.items.find((item) => item.id === own.subject.targetId);

    expect(target).toMatchObject({
      name: 'Edited for overview',
      configVersion: '9007199254740994',
      accessConfigVersion: 11,
      policy: { mode: 'inherit' },
    });
    expect(page.groups).toContainEqual(group);
    expect(group).toMatchObject({ name: 'Renamed for overview', configVersion: 2 });
  });

  it.each(['manager', 'supervisor'] as const)('denies the %s role', async (role) => {
    const subject = await fixture.http.seed(role, false);
    const response = await fixture.read(subject);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'ACCESS_DENIED' } });
  });

  it.each([
    ['blocked', 401],
    ['revoked', 401],
    ['inactive', 404],
  ] as const)('denies current %s authority', async (kind, status) => {
    const own = await fixture.seed();
    await fixture.events.deny(own.subject, kind);
    const response = await fixture.read(own.subject);

    expect(response.status).toBe(status);
    expect(JSON.stringify(await response.json())).not.toContain('items');
  });

  it('requires a genuine local cookie without ambient bearer upgrade', async () => {
    const own = await fixture.seed();
    const anonymous = await fixture.read();
    const bearer = await fixture.read(own.subject, '', { authorization: 'Bearer dialog-fixture' });

    expect(anonymous.status).toBe(401);
    expect(bearer.status).toBe(403);
  });

  it('denies a real platform session without tenant context', async () => {
    const cookie = await fixture.events.platformCookie();
    const response = await fixture.read(undefined, '', { cookie });

    expect(response.status).toBe(401);
  });

  it.each([
    '?tenantId=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '?userId=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '?policy=inherit',
    '?cursor=opaque',
    '?limit=0',
    '?limit=101',
    '?limit=1&limit=2',
    '?afterUserId=invalid',
  ])('rejects the unapproved query %s', async (query) => {
    const own = await fixture.seed();
    const response = await fixture.read(own.subject, query);

    expect(response.status).toBe(400);
  });

  it('rejects hidden tenant selectors in a GET body', async () => {
    const own = await fixture.seed();
    const response = await fixture.body(own.subject);

    expect(response.status).toBe(400);
    expect(response.body).not.toContain('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  });

  it('revoked role cannot replay a prior overview response through the API', async () => {
    const own = await fixture.seed(false);
    await fixture.page(own.subject);
    const revoked = await fixture.http.patch(own.subject, { role: 'manager' });
    const response = await fixture.read(own.subject);

    expect(revoked.status).toBe(200);
    expect(response.status).toBe(401);
    expect(JSON.stringify(await response.json())).not.toContain('items');
  });

  it('does not require an audit cursor key for directory pagination', async () => {
    const http = await openTenantAuditHttp(false);
    const missingKey = new TenantAdminOverviewFixture(http);
    try {
      const own = await missingKey.seed();
      const page = await missingKey.page(own.subject, '?limit=1');
      expect(page.items).toHaveLength(1);
      expect(page.nextAfterUserId).not.toBeNull();
    } finally {
      await missingKey.close();
    }
    expect(http.exits).toEqual([{ code: 0, signal: null }]);
  }, 20_000);
});

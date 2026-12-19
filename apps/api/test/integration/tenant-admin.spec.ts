import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TenantAdminFixture } from '../fixtures/tenant-admin.js';
import { openTenantAuditHttp } from '../fixtures/tenant-admin-http.js';

describe('Tenant administrative audit through compiled AppModule and real PostgreSQL', () => {
  let fixture: TenantAdminFixture;
  beforeAll(async () => {
    fixture = new TenantAdminFixture(await openTenantAuditHttp());
  });
  afterAll(async () => {
    await fixture.close();
    expect(fixture.http.exits).toEqual([{ code: 0, signal: null }]);
  });

  it('returns all 19 closed actions through real022 append', async () => {
    const subject = await fixture.http.seed();
    const actions = await fixture.closedCatalog(subject);
    const page = await fixture.page(subject);

    expect(page.items.map((event) => event.action).sort()).toEqual(actions);
    expect(page.items).toHaveLength(19);
    expect(actions).toContain('provider_read.boundary_block');
    expect(actions).toContain('provider_read.boundary_reopen');
    expect(page.nextCursor).toBeNull();
    expect(JSON.stringify(page)).not.toContain('tenant-audit-secret-marker');
    expect(JSON.stringify(page)).not.toContain('tenant-audit-body-marker');
    expect(JSON.stringify(page)).not.toContain(subject.tenantId);
    expect(Object.keys(page.items[0] ?? {}).sort()).toEqual([
      'action',
      'actorId',
      'correlationId',
      'entityId',
      'id',
      'level',
      'occurredAt',
      'outcome',
      'reason',
      'schemaVersion',
    ]);
  });

  it('preserves nullable actor and entity metadata', async () => {
    const subject = await fixture.http.seed();
    await fixture.record(subject, 'sso.failure', false, true);
    const page = await fixture.page(subject);

    expect(page.items[0]).toMatchObject({ actorId: null, entityId: null, action: 'sso.failure' });
    expect(page.items).toHaveLength(1);
  });

  it('allows an ordinary tenant admin without owner grant', async () => {
    const subject = await fixture.http.seed('tenant_admin', false);
    const id = await fixture.record(subject);
    const page = await fixture.page(subject);

    expect(page.items.map((event) => event.id)).toEqual([id]);
  });

  it('keeps an empty tenant audit isolated', async () => {
    const subject = await fixture.http.seed();
    const foreign = await fixture.http.seed();
    await fixture.record(foreign);
    const page = await fixture.page(subject);

    expect(page).toEqual({ items: [], nextCursor: null });
  });

  it('filters hidden rows before LIMIT and preserves tie order', async () => {
    const subject = await fixture.http.seed();
    const foreign = await fixture.http.seed();
    const expected = await fixture.events(subject, 51);
    await fixture.record(subject, 'message.read', true);
    await fixture.record(foreign, 'admin.change', true);
    const first = await fixture.page(subject);
    const second = await fixture.page(
      subject,
      '?cursor=' + encodeURIComponent(first.nextCursor ?? ''),
    );

    expect(first.items.map((event) => event.id)).toEqual(expected.slice(0, 50));
    expect(second.items.map((event) => event.id)).toEqual(expected.slice(50));
    expect(first.items[0]?.occurredAt).toBe('2026-01-01T00:00:00.000001Z');
    expect(second.nextCursor).toBeNull();
  });

  it('reads preserve versions, audit and durable intents', async () => {
    const subject = await fixture.http.seed();
    await fixture.record(subject);
    const before = await fixture.state(subject);
    await fixture.page(subject);
    await fixture.page(subject);
    const after = await fixture.state(subject);

    expect(after).toEqual(before);
    expect(after).toMatchObject({
      audit: 1,
      identity_version: '1',
      access_version: '1',
      access_revision: '1',
    });
  });

  it.each(['manager', 'supervisor'] as const)(
    'denies %s without returning metadata',
    async (role) => {
      const subject = await fixture.http.seed(role, false);
      await fixture.record(subject);
      const response = await fixture.http.list(subject);
      const body: unknown = await response.json();

      expect(response.status).toBe(403);
      expect(body).toMatchObject({ error: { code: 'ACCESS_DENIED' } });
      expect(JSON.stringify(body)).not.toContain(subject.tenantId);
      expect(JSON.stringify(body)).not.toContain('items');
    },
  );

  it.each([
    ['blocked', 401],
    ['revoked', 401],
    ['inactive', 404],
  ] as const)('denies %s authority before the tenant projection', async (kind, status) => {
    const subject = await fixture.http.seed();
    await fixture.record(subject);
    await fixture.deny(subject, kind);
    const response = await fixture.http.list(subject);
    const body: unknown = await response.json();

    expect(response.status).toBe(status);
    expect(JSON.stringify(body)).not.toContain('items');
    expect(JSON.stringify(body)).not.toContain(subject.actorId);
  });

  it('requires a real local session', async () => {
    const response = await fixture.http.list();

    expect(response.status).toBe(401);
  });

  it('denies dialog bearer with ambient admin cookie', async () => {
    const subject = await fixture.http.seed();
    const response = await fixture.http.list(subject, '', {
      authorization: 'Bearer dialog-scoped-fixture',
    });

    expect(response.status).toBe(403);
  });

  it('denies a real platform identity without tenant context', async () => {
    const cookie = await fixture.platformCookie();
    const response = await fixture.http.list(undefined, '', { cookie });

    expect(response.status).toBe(401);
  });

  it.each([
    '?tenantId=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '?action=admin.change',
    '?actorId=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '?limit=0',
    '?limit=51',
    '?limit=1.5',
    '?limit=1&limit=2',
    '?cursor=',
  ])('rejects strict unapproved query %s', async (query) => {
    const subject = await fixture.http.seed();
    const response = await fixture.http.list(subject, query);

    expect(response.status).toBe(400);
  });

  it('rejects GET bodies with hidden tenant selectors', async () => {
    const subject = await fixture.http.seed();
    const response = await fixture.body(subject);

    expect(response.status).toBe(400);
    expect(response.body).not.toContain('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  });

  it('pairs a tampered token with its valid original', async () => {
    const subject = await fixture.http.seed();
    const token = await fixture.cursor(subject);
    const tampered = fixture.tamper(token);
    const invalid = await fixture.http.list(
      subject,
      '?limit=1&cursor=' + encodeURIComponent(tampered),
    );
    const original = await fixture.http.list(
      subject,
      '?limit=1&cursor=' + encodeURIComponent(token),
    );

    expect(invalid.status).toBe(409);
    expect(await invalid.json()).toMatchObject({ error: { code: 'CURSOR_EXPIRED' } });
    expect(original.status).toBe(200);
  });

  it('binds cursors to tenant and current actor', async () => {
    const subject = await fixture.http.seed();
    const token = await fixture.cursor(subject);
    const otherTenant = await fixture.http.seed();
    const otherActor = await fixture.secondActor(subject);
    const query = '?limit=1&cursor=' + encodeURIComponent(token);
    const foreign = await fixture.http.list(otherTenant, query);
    const actor = await fixture.http.list(otherActor, query);
    const original = await fixture.http.list(subject, query);

    expect(foreign.status).toBe(409);
    expect(actor.status).toBe(409);
    expect(original.status).toBe(200);
  });

  it('binds the cursor to page limit', async () => {
    const subject = await fixture.http.seed();
    const token = await fixture.cursor(subject);
    const response = await fixture.http.list(
      subject,
      '?limit=2&cursor=' + encodeURIComponent(token),
    );

    expect(response.status).toBe(409);
  });

  it('pairs expiry rejection with a same-context valid control', async () => {
    const subject = await fixture.http.seed();
    const token = await fixture.cursor(subject);
    const valid = fixture.rewriteCursor(token);
    const expired = fixture.rewriteCursor(token, -7200);
    const current = await fixture.http.list(
      subject,
      '?limit=1&cursor=' + encodeURIComponent(valid),
    );
    const old = await fixture.http.list(subject, '?limit=1&cursor=' + encodeURIComponent(expired));

    expect(current.status).toBe(200);
    expect(old.status).toBe(409);
    expect(await old.json()).toMatchObject({ error: { code: 'CURSOR_EXPIRED' } });
  });

  it('keeps startup available when the cursor key is absent', async () => {
    const http = await openTenantAuditHttp(false);
    try {
      const subject = await http.seed();
      const response = await http.list(subject);
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ error: { code: 'DEPENDENCY_UNAVAILABLE' } });
      expect((await fetch(http.origin + '/api/health/ready')).status).toBe(200);
    } finally {
      await http.close();
    }
    expect(http.exits).toEqual([{ code: 0, signal: null }]);
  }, 20_000);
});

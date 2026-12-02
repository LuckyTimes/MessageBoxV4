import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TenantAdminFixture } from '../fixtures/tenant-admin.js';
import { openTenantAuditHttp } from '../fixtures/tenant-admin-http.js';

describe('Tenant administrative audit original failed-case recovery', () => {
  let fixture: TenantAdminFixture;
  beforeAll(async () => {
    fixture = new TenantAdminFixture(await openTenantAuditHttp());
  });
  afterAll(async () => {
    await fixture.close();
    expect(fixture.http.exits).toEqual([{ code: 0, signal: null }]);
  });

  it('invalidates cursors after an Access revision change', async () => {
    const subject = await fixture.http.seed();
    const token = await fixture.cursor(subject);
    await fixture.changeAccessRevision(subject);
    const response = await fixture.http.list(
      subject,
      '?limit=1&cursor=' + encodeURIComponent(token),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'CURSOR_EXPIRED' } });
  });

  it('fails safely on invalid stored audit', async () => {
    const subject = await fixture.http.seed();
    await fixture.corrupt(subject);
    const response = await fixture.http.list(subject);
    const body: unknown = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ error: { code: 'DEPENDENCY_UNAVAILABLE' } });
    expect(JSON.stringify(body)).not.toContain('tenant-audit-secret-marker');
    expect(JSON.stringify(body)).not.toContain('items');
  });
});

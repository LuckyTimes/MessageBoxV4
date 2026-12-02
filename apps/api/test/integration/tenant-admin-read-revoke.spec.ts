import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TenantAdminFixture } from '../fixtures/tenant-admin.js';
import { openTenantAuditHttp } from '../fixtures/tenant-admin-http.js';

describe('Tenant administrative audit read-revoke third attempt', () => {
  let fixture: TenantAdminFixture;
  beforeAll(async () => {
    fixture = new TenantAdminFixture(await openTenantAuditHttp());
  });
  afterAll(async () => {
    await fixture.close();
    expect(fixture.http.exits).toEqual([{ code: 0, signal: null }]);
  });

  it('serializes a read snapshot before role revoke', async () => {
    const subject = await fixture.http.seed('tenant_admin', false);
    const observation = await fixture.race(subject);

    expect(observation).toEqual({ snapshot: 200, mutation: 200, current: 401 });
  });
});

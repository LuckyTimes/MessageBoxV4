import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  openDatabaseFixture,
  bindingA,
  bindingB,
  requestA,
  requestB,
} from '../../../test/fixtures/database.js';

describe('real runtime role tenant isolation', () => {
  let fixture: Awaited<ReturnType<typeof openDatabaseFixture>>;
  beforeAll(async () => {
    fixture = await openDatabaseFixture('fixture_tenant');
    await fixture.admin.query(
      "INSERT INTO fixture_tenant.records(tenant_id,id) VALUES ($1,'same-id'),($2,'same-id')",
      [bindingA.tenantId, bindingB.tenantId],
    );
  });
  afterAll(async () => {
    await fixture.close();
  });

  it('restricts a predicate-free SELECT to the immutable transaction tenant', async () => {
    const a = await fixture.runner.run(requestA, async (scope) =>
      fixture.database
        .resolve(scope, bindingA)
        .execute<{ tenant_id: string }>(sql`SELECT tenant_id FROM fixture_tenant.records`),
    );
    const b = await fixture.runner.run(requestB, async (scope) =>
      fixture.database
        .resolve(scope, bindingB)
        .execute<{ tenant_id: string }>(sql`SELECT tenant_id FROM fixture_tenant.records`),
    );
    expect(a.rows).toEqual([{ tenant_id: bindingA.tenantId }]);
    expect(b.rows).toEqual([{ tenant_id: bindingB.tenantId }]);
  });

  it('rejects a foreign tenant write even when the owning query omits an application guard', async () => {
    await expect(
      fixture.runner.run(requestA, async (scope) =>
        fixture.database
          .resolve(scope, bindingA)
          .execute(
            sql`INSERT INTO fixture_tenant.records(tenant_id,id) VALUES (${bindingB.tenantId},'foreign')`,
          ),
      ),
    ).rejects.toThrow();
  });

  it('rejects mismatched binding before SQL and cannot truncate tenant data', async () => {
    await expect(
      fixture.runner.run(requestA, async (scope) => {
        expect(() => fixture.database.resolve(scope, bindingB)).toThrow();
        await fixture.database
          .resolve(scope, bindingA)
          .execute(sql`TRUNCATE fixture_tenant.records`);
      }),
    ).rejects.toThrow();
  });

  it('does not let a predicate-free update affect the other tenant', async () => {
    await fixture.runner.run(requestA, async (scope) =>
      fixture.database
        .resolve(scope, bindingA)
        .execute(sql`UPDATE fixture_tenant.records SET amount=9`),
    );
    const result = await fixture.admin.query<{ amount: string }>(
      'SELECT amount FROM fixture_tenant.records WHERE tenant_id=$1',
      [bindingB.tenantId],
    );
    expect(result.rows[0]?.amount).toBe('0');
  });
});

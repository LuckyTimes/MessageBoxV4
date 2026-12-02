import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import {
  openDatabaseFixture,
  mintTestAdmission,
  requestA,
  requestB,
  bindingA,
  bindingB,
  type DatabaseFixture,
} from '../fixtures/database.js';
import { sqlState } from '../../src/platform/database/transaction.js';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { auditActions, type AuditEvent } from '../../src/modules/audit/domain/audit-event.js';
import {
  AuditRepository,
  RecordEventUseCase,
} from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { auditEvents } from '../../src/modules/audit/infrastructure/persistence/audit-event.table.js';
import { toAuditInsert } from '../../src/modules/audit/infrastructure/persistence/audit-event.mapper.js';

let fixture: DatabaseFixture;
let repository: DrizzleAuditRepository;
let useCase: RecordEventUseCase;

beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
  repository = new DrizzleAuditRepository(fixture.database);
  useCase = new RecordEventUseCase(fixture.runner, repository);
});
afterAll(async () => {
  await fixture.close();
});

function makeEvent(tenantId: string = bindingA.tenantId): AuditEvent {
  return {
    schemaVersion: 1,
    id: randomUUID(),
    tenantId,
    actorId: null,
    entityId: null,
    correlationId: randomUUID(),
    occurredAt: new Date().toISOString(),
    action: 'send.stage',
    level: 'info',
    outcome: 'staged',
    reason: 'none',
  };
}
async function ownRows(id: string): Promise<(typeof auditEvents.$inferSelect)[]> {
  return fixture.runner.run(requestA, async (scope) =>
    fixture.database
      .resolve(scope, bindingA)
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.id, id)),
  );
}
async function errorState(work: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await work();
    return undefined;
  } catch (error) {
    return sqlState(error);
  }
}

class DuplicateInsertRepository extends AuditRepository {
  append(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    event: AuditEvent,
  ): Promise<'staged'> {
    return fixture.database
      .resolve(scope, binding)
      .insert(auditEvents)
      .values(toAuditInsert(event))
      .then(() => 'staged');
  }
}

describe('generated audit persistence with the nonowner runtime role', () => {
  it('persists the staged event only after the caller commits', async () => {
    const event = makeEvent();

    await expect(
      fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event)),
    ).resolves.toBe('staged');
    const [stored] = await ownRows(event.id);

    expect(stored).toMatchObject({
      id: event.id,
      tenantId: event.tenantId,
      correlationId: event.correlationId,
      action: event.action,
    });
  });

  it('removes staged audit when the caller rolls back', async () => {
    const event = makeEvent();

    await expect(
      fixture.runner.run(requestA, async (scope) => {
        expect(await useCase.execute(scope, bindingA, event)).toBe('staged');
        throw new Error('synthetic business rollback');
      }),
    ).rejects.toThrow('synthetic business rollback');

    expect(await ownRows(event.id)).toEqual([]);
  });

  it('serializes duplicate occurrence inserts and retains exactly one row', async () => {
    const event = makeEvent();

    const outcomes = await Promise.all([
      fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event)),
      fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event)),
    ]);

    expect(outcomes.sort()).toEqual(['duplicate_staged', 'staged']);
    expect(await ownRows(event.id)).toHaveLength(1);
  });

  it('reports conflicting reuse without changing the persisted event', async () => {
    const event = makeEvent();
    await fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event));

    await expect(
      fixture.runner.run(requestA, (scope) =>
        useCase.execute(scope, bindingA, { ...event, action: 'revoke.stage' }),
      ),
    ).resolves.toBe('conflict');

    expect(await ownRows(event.id)).toMatchObject([{ action: 'send.stage' }]);
  });

  it('allows equal occurrence ids in separate tenants without exposing the other tenant', async () => {
    const event = makeEvent();
    const other = {
      ...event,
      tenantId: bindingB.tenantId,
      action: 'revoke.stage',
    } satisfies AuditEvent;
    await fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event));
    await fixture.runner.run(requestB, (scope) => useCase.execute(scope, bindingB, other));

    const visible = await fixture.runner.run(requestB, async (scope) =>
      fixture.database
        .resolve(scope, bindingB)
        .select()
        .from(auditEvents)
        .where(eq(auditEvents.id, event.id)),
    );

    expect(visible).toHaveLength(1);
    expect(visible).toMatchObject([{ tenantId: bindingB.tenantId, action: 'revoke.stage' }]);
  });

  it('rejects a cross-tenant insert through the actual RLS policy', async () => {
    const event = makeEvent(bindingB.tenantId);

    const code = await errorState(() =>
      fixture.runner.run(requestA, (scope) => repository.append(scope, bindingA, event)),
    );

    expect(code).toBe('42501');
  });

  it('denies update privilege even on an owned row', async () => {
    const event = makeEvent();
    await fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event));

    const code = await errorState(() =>
      fixture.runner.run(requestA, async (scope) =>
        fixture.database
          .resolve(scope, bindingA)
          .update(auditEvents)
          .set({ level: 'warning' })
          .where(eq(auditEvents.id, event.id)),
      ),
    );

    expect(code).toBe('42501');
    expect(await ownRows(event.id)).toMatchObject([{ level: 'info' }]);
  });

  it('denies delete privilege even on an owned row', async () => {
    const event = makeEvent();
    await fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, event));

    const code = await errorState(() =>
      fixture.runner.run(requestA, async (scope) =>
        fixture.database
          .resolve(scope, bindingA)
          .delete(auditEvents)
          .where(eq(auditEvents.id, event.id)),
      ),
    );

    expect(code).toBe('42501');
    expect(await ownRows(event.id)).toHaveLength(1);
  });

  it('recovers an optional insert failure before allowing the business transaction to commit', async () => {
    const existing = makeEvent();
    const next = makeEvent();
    await fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, existing));
    const failingUseCase = new RecordEventUseCase(fixture.runner, new DuplicateInsertRepository());

    const result = await fixture.runner.run(requestA, async (scope) => {
      expect(await failingUseCase.execute(scope, bindingA, existing)).toBe('failed_safe');
      return useCase.execute(scope, bindingA, next);
    });

    expect(result).toBe('staged');
    expect(await ownRows(existing.id)).toHaveLength(1);
    expect(await ownRows(next.id)).toHaveLength(1);
  });

  it('confirms FORCE RLS and nonowner nonbypass runtime identity', async () => {
    const result = await fixture.runner.run(requestA, async (scope) =>
      fixture.database.resolve(scope, bindingA).execute(sql`
      SELECT current_user = 'mb4_runtime' AS runtime_role,
        NOT r.rolsuper AND NOT r.rolbypassrls AS restricted,
        c.relrowsecurity AND c.relforcerowsecurity AS forced,
        pg_get_userbyid(c.relowner) = 'mb4_migrator' AS migrator_owner
      FROM pg_roles r, pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE r.rolname = current_user AND n.nspname = 'audit' AND c.relname = 'events'
    `),
    );

    expect(result.rows).toEqual([
      { runtime_role: true, restricted: true, forced: true, migrator_owner: true },
    ]);
  });
});

describe('audit consumer contract completion', () => {
  it.each(auditActions)(
    'preserves the safe fields of %s across an asynchronous boundary',
    async (action) => {
      const binding = { ...bindingA, actorId: randomUUID() };
      const request = { ...requestA, admission: mintTestAdmission(binding) };
      const event = { ...makeEvent(), action, actorId: binding.actorId, entityId: randomUUID() };
      const context = Object.freeze({ correlationId: event.correlationId });

      const outcome = await Promise.resolve(context).then((job) =>
        fixture.runner.run(request, (scope) =>
          useCase.execute(scope, binding, {
            ...event,
            correlationId: job.correlationId,
          }),
        ),
      );
      const [stored] = await ownRows(event.id);

      expect(outcome).toBe('staged');
      expect(stored).toMatchObject({
        schemaVersion: 1,
        tenantId: event.tenantId,
        actorId: binding.actorId,
        entityId: event.entityId,
        action,
        correlationId: context.correlationId,
        level: 'info',
        outcome: 'staged',
        reason: 'none',
      });
    },
  );

  it('keeps parallel tenant jobs with equal correlation and occurrence ids isolated', async () => {
    const first = makeEvent();
    const second = { ...first, tenantId: bindingB.tenantId, action: 'revoke.stage' } as const;

    await Promise.all([
      Promise.resolve().then(() =>
        fixture.runner.run(requestA, (scope) => useCase.execute(scope, bindingA, first)),
      ),
      Promise.resolve().then(() =>
        fixture.runner.run(requestB, (scope) => useCase.execute(scope, bindingB, second)),
      ),
    ]);
    const a = await ownRows(first.id);
    const b = await fixture.runner.run(requestB, (scope) =>
      fixture.database
        .resolve(scope, bindingB)
        .select()
        .from(auditEvents)
        .where(eq(auditEvents.id, first.id)),
    );

    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0]).toMatchObject({ tenantId: bindingA.tenantId, action: 'send.stage' });
    expect(b[0]).toMatchObject({ tenantId: bindingB.tenantId, action: 'revoke.stage' });
  });
});

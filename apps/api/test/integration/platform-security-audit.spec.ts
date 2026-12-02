import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabaseFixture, requestA, type DatabaseFixture } from '../fixtures/database.js';
import {
  PinnedSecurityDenialStatement,
  PostgresSecurityDenialWrite,
} from '../../src/platform/database/control-write.adapter.js';
import {
  DrizzlePlatformSecurityRepository,
  platformSecurityInsertStatement,
} from '../../src/modules/audit/infrastructure/persistence/drizzle-platform-security.repository.js';
import { toPlatformSecurityInsert } from '../../src/modules/audit/infrastructure/persistence/platform-security-failure.mapper.js';
import { sqlState } from '../../src/platform/database/transaction.js';

let fixture: DatabaseFixture;
let repository: DrizzlePlatformSecurityRepository;
beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
  const registration = new PinnedSecurityDenialStatement();
  repository = new DrizzlePlatformSecurityRepository(
    new PostgresSecurityDenialWrite(fixture.pool, registration),
    registration,
  );
  repository.onModuleInit();
});
afterAll(async () => {
  await fixture.close();
});

function failure() {
  return {
    action: 'authentication_denied',
    reason: 'ACCESS_DENIED',
    correlationId: randomUUID(),
  } as const;
}
async function denied(statement: string): Promise<string | undefined> {
  const checkout = await fixture.pool.checkout(new AbortController().signal);
  try {
    await checkout.client.query(statement);
    return undefined;
  } catch (error) {
    return sqlState(error);
  } finally {
    await fixture.pool.release(checkout);
  }
}

describe('platform denial append with fixed control purpose', () => {
  it('persists an anonymous denial after business rollback without inventing identity', async () => {
    const input = failure();
    await expect(
      fixture.runner.run(requestA, () => Promise.reject(new Error('rollback'))),
    ).rejects.toThrow('rollback');

    expect(await repository.appendFailure(input)).toBe('recorded');
    const rows = await fixture.admin.query(
      'SELECT tenant_id,actor_id,action,reason,http_status FROM audit.platform_security_failures WHERE correlation_id=$1',
      [input.correlationId],
    );

    expect(rows.rows).toEqual([
      {
        tenant_id: null,
        actor_id: null,
        action: input.action,
        reason: input.reason,
        http_status: 403,
      },
    ]);
  });

  it('rejects unknown actions and reasons before database access', () => {
    expect(toPlatformSecurityInsert({ ...failure(), action: 'account_read' })).toBeNull();
    expect(toPlatformSecurityInsert({ ...failure(), reason: 'PRIVATE_REASON' })).toBeNull();
    expect(toPlatformSecurityInsert({ ...failure(), tenantId: randomUUID() })).toBeNull();
    expect(toPlatformSecurityInsert({ ...failure(), httpStatus: 200 })).toBeNull();
  });

  it('rejects inconsistent action reason and status at the fixed writer', async () => {
    const registry = new PinnedSecurityDenialStatement();
    registry.registerSecurityDenial(platformSecurityInsertStatement);
    const writer = new PostgresSecurityDenialWrite(fixture.pool, registry);
    const base = { ...failure(), eventId: randomUUID(), httpStatus: 401 } as const;

    expect(await writer.append(base)).toBe('failed_safe');
    expect(toPlatformSecurityInsert({ ...failure(), reason: 'LAUNCH_UNAVAILABLE' })).toBeNull();
  });

  it('denies runtime SELECT', async () => {
    expect(await denied('SELECT * FROM audit.platform_security_failures')).toBe('42501');
  });

  it('denies runtime UPDATE', async () => {
    expect(await denied('UPDATE audit.platform_security_failures SET actor_id=NULL')).toBe('42501');
  });

  it('denies runtime DELETE', async () => {
    expect(await denied('DELETE FROM audit.platform_security_failures')).toBe('42501');
  });

  it('rejects unscoped runtime INSERT without a control purpose', async () => {
    expect(
      await denied(
        "INSERT INTO audit.platform_security_failures (id,action,reason,http_status,correlation_id) VALUES (gen_random_uuid(),'authentication_denied','ACCESS_DENIED',403,gen_random_uuid())",
      ),
    ).toBe('42501');
  });

  it('contains cancellation without publishing a successful append', async () => {
    const controller = new AbortController();
    controller.abort();

    expect(await repository.appendFailure(failure(), controller.signal)).toBe('failed_safe');
  });
});

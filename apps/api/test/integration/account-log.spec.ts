import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  openDatabaseFixture,
  requestA,
  requestB,
  bindingA,
  bindingB,
  type DatabaseFixture,
} from '../fixtures/database.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import type { TrustedTenantBinding } from '../../src/platform/database/transaction-scope.js';
import type { AccountLogInput } from '../../src/modules/audit/application/account-log.facade.js';
import { DrizzleAccountLogRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-account-log.repository.js';
import { mapAccountLog } from '../../src/modules/audit/infrastructure/persistence/account-log.mapper.js';

let fixture: DatabaseFixture;
let repository: DrizzleAccountLogRepository;
beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
  repository = new DrizzleAccountLogRepository(fixture.database, fixture.runner);
});
afterAll(async () => {
  await fixture.close();
});
function input(): AccountLogInput {
  return {
    accountId: randomUUID(),
    operation: 'auth_command',
    direction: 'system',
    outcome: 'error',
    level: 'error',
    code: 'connector_unavailable',
    httpStatus: 503,
    dedupe: null,
    throttle: false,
  };
}
function request(
  value: AccountLogInput,
  binding: TrustedTenantBinding = bindingA,
  base = requestA,
): TransactionRequest {
  return {
    ...base,
    timeoutMs: 250,
    dbOnlyAttempts: 1,
    locks: [
      ...base.locks,
      {
        rank: 20,
        namespace: 'account',
        tenantId: binding.tenantId,
        resourceId: value.accountId,
        mode: 'exclusive',
      },
    ],
  };
}
function append(value: AccountLogInput, binding: TrustedTenantBinding = bindingA, base = requestA) {
  return fixture.runner.run(request(value, binding, base), (scope) =>
    repository.append(scope, binding, value),
  );
}
async function rows(value: AccountLogInput, binding: TrustedTenantBinding = bindingA) {
  const result = await fixture.admin.query<{
    code: string | null;
    http_status: number | null;
    dedupe_key: string | null;
  }>(
    'SELECT code,http_status,dedupe_key FROM audit.account_logs WHERE tenant_id=$1 AND account_id=$2',
    [binding.tenantId, value.accountId],
  );
  return result.rows;
}

describe('account diagnostics storage only, synthetic authority', () => {
  it('allows repeated events when explicit dedupe is null', async () => {
    const value = input();
    expect(await append(value)).toBe('staged');
    expect(await append(value)).toBe('staged');
    expect(await rows(value)).toHaveLength(2);
  });
  it('deduplicates explicit occurrences under concurrent writes', async () => {
    const value = { ...input(), dedupe: 'synthetic-occurrence' };
    expect((await Promise.all([append(value), append(value)])).sort()).toEqual([
      'duplicate_staged',
      'staged',
    ]);
    expect(await rows(value)).toHaveLength(1);
  });
  it('serializes concurrent rolling throttle checks', async () => {
    const value = { ...input(), throttle: true };
    expect((await Promise.all([append(value), append(value)])).sort()).toEqual([
      'staged',
      'throttled',
    ]);
    expect(await rows(value)).toHaveLength(1);
  });
  it('retains a rolling thirty second denial across bucket boundaries', async () => {
    const value = { ...input(), throttle: true };
    await append(value);
    await fixture.admin.query(
      "UPDATE audit.account_logs SET created_at=clock_timestamp()-interval '1 second',dedupe_key='previous-bucket' WHERE tenant_id=$1 AND account_id=$2",
      [bindingA.tenantId, value.accountId],
    );
    expect(await append(value)).toBe('throttled');
  });
  it('permits another record after the rolling interval and old bucket expire', async () => {
    const value = { ...input(), throttle: true };
    await append(value);
    await fixture.admin.query(
      "UPDATE audit.account_logs SET created_at=clock_timestamp()-interval '31 seconds',dedupe_key='old-bucket' WHERE tenant_id=$1 AND account_id=$2",
      [bindingA.tenantId, value.accountId],
    );
    expect(await append(value)).toBe('staged');
    expect(await rows(value)).toHaveLength(2);
  });
  it('keeps equal account and occurrence identifiers isolated by tenant', async () => {
    const value = { ...input(), dedupe: 'same-occurrence' };
    expect(await append(value)).toBe('staged');
    expect(await append(value, bindingB, requestB)).toBe('staged');
    expect(await rows(value, bindingB)).toHaveLength(1);
  });
  it('normalizes unsafe code and invalid HTTP status before persistence', async () => {
    const value = { ...input(), code: 'synthetic-private-reason', httpStatus: 999 };
    await append(value);
    expect(await rows(value)).toEqual([
      { code: 'operation_rejected', http_status: null, dedupe_key: null },
    ]);
    expect(mapAccountLog({ ...value, operation: 'unknown_producer' })).toBeNull();
  });
  it('rejects absent account serialization locks', async () => {
    const value = input();
    await expect(
      fixture.runner.run(requestA, (scope) => repository.append(scope, bindingA, value)),
    ).rejects.toThrow();
    expect(await rows(value)).toEqual([]);
  });
  it('cancels a blocked diagnostic write with a 250ms request budget', async () => {
    const value = input();
    let entered: () => void = () => undefined;
    let release: () => void = () => undefined;
    const acquired = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const holder = fixture.runner.run({ ...request(value), timeoutMs: 2000 }, async () => {
      entered();
      await hold;
    });
    await acquired;
    try {
      await expect(append(value)).rejects.toThrow();
    } finally {
      release();
      await holder;
    }
    expect(await rows(value)).toEqual([]);
  });
  it('rejects a forged binding on an actual tenant scope', async () => {
    const value = input();
    await expect(
      fixture.runner.run(request(value), (scope) => repository.append(scope, bindingB, value)),
    ).rejects.toThrow();
    expect(await rows(value)).toEqual([]);
    expect(await rows(value, bindingB)).toEqual([]);
  });
  it('persists separate diagnostics after a known business rollback', async () => {
    const value = input();
    await expect(
      fixture.runner.run(requestA, () => Promise.reject(new Error('business rollback'))),
    ).rejects.toThrow();
    expect(await append(value)).toBe('staged');
    expect(await rows(value)).toHaveLength(1);
  });
});

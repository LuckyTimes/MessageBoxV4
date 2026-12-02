import { describe, expect, it } from 'vitest';
import {
  TransactionRunner,
  type SavepointResult,
  type TransactionRequest,
} from '#platform/database/transaction-runner';
import type {
  TransactionScope,
  SessionLockHandle,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import type { AuditEvent } from '../domain/audit-event.js';
import { AuditRepository, RecordEventUseCase } from './record-event.js';

const tenantId = 'fb868491-9458-4583-a33a-e8993469b877';
const binding: TrustedTenantBinding = { tenantId, actorId: '79f0461a-e5aa-4db4-bab8-a723843c3587' };
const scope: TransactionScope = { tenantId, operationId: 'audit-fixture', locks: [] };
const event: AuditEvent = {
  schemaVersion: 1,
  id: 'ca980986-e032-4230-a6f4-3acd5c549ed6',
  tenantId,
  actorId: null,
  entityId: null,
  correlationId: '7dc8eaaa-af53-4b9f-8bf9-a61bc86d5463',
  occurredAt: '2026-11-09T00:00:00.000Z',
  action: 'contact.create',
  level: 'info',
  outcome: 'staged',
  reason: 'none',
};

class FixtureTransactions extends TransactionRunner {
  constructor(private readonly mode: 'staged' | 'rolled_back' | 'fatal') {
    super();
  }
  run<T>(_request: TransactionRequest, _work: (scope: TransactionScope) => Promise<T>): Promise<T> {
    return Promise.reject(new Error('not used'));
  }
  withSessionLocks<T>(
    _request: TransactionRequest,
    _work: (handle: SessionLockHandle) => Promise<T>,
  ): Promise<T> {
    return Promise.reject(new Error('not used'));
  }
  runWithSessionLocks<T>(
    _handle: SessionLockHandle,
    _request: TransactionRequest,
    _work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    return Promise.reject(new Error('not used'));
  }
  assertActive(): TrustedTenantBinding {
    return binding;
  }
  assertSessionActive(_handle: SessionLockHandle): void {
    throw new Error('not used');
  }
  async withSavepoint<T>(
    parent: TransactionScope,
    work: (child: TransactionScope) => Promise<T>,
  ): Promise<SavepointResult<T>> {
    if (this.mode === 'fatal') throw new Error('transaction poisoned');
    if (this.mode === 'rolled_back') return { status: 'rolled_back' };
    return { status: 'staged', value: await work({ ...parent }) };
  }
}
class FixtureRepository extends AuditRepository {
  readonly rows: AuditEvent[] = [];
  append(
    _scope: TransactionScope,
    _binding: TrustedTenantBinding,
    input: AuditEvent,
  ): Promise<'staged' | 'duplicate_staged' | 'conflict'> {
    const existing = this.rows.find(
      (row) => row.id === input.id && row.tenantId === input.tenantId,
    );
    if (existing)
      return Promise.resolve(
        JSON.stringify(existing) === JSON.stringify(input) ? 'duplicate_staged' : 'conflict',
      );
    this.rows.push(input);
    return Promise.resolve('staged');
  }
}

describe('audit staging boundary', () => {
  it('stages contact creation without personal fields or claiming an outer commit', async () => {
    const repository = new FixtureRepository();
    const useCase = new RecordEventUseCase(new FixtureTransactions('staged'), repository);

    const contactEvent = {
      ...event,
      displayName: 'synthetic-private-name',
      phones: ['synthetic-private-phone'],
    };

    await expect(useCase.execute(scope, binding, contactEvent)).resolves.toBe('staged');
    expect(repository.rows).toEqual([event]);
  });

  it('rejects a different tenant before invoking persistence', async () => {
    const repository = new FixtureRepository();
    const useCase = new RecordEventUseCase(new FixtureTransactions('staged'), repository);

    await expect(
      useCase.execute(scope, binding, {
        ...event,
        tenantId: '72242aee-c0fb-43e6-9f78-a3800bcc367e',
      }),
    ).resolves.toBe('invalid_input');
    expect(repository.rows).toEqual([]);
  });

  it('distinguishes a repeated occurrence from conflicting reuse', async () => {
    const useCase = new RecordEventUseCase(
      new FixtureTransactions('staged'),
      new FixtureRepository(),
    );

    await expect(useCase.execute(scope, binding, event)).resolves.toBe('staged');
    await expect(useCase.execute(scope, binding, event)).resolves.toBe('duplicate_staged');
    await expect(
      useCase.execute(scope, binding, { ...event, action: 'revoke.stage' }),
    ).resolves.toBe('conflict');
  });

  it('returns failed_safe only after the runner confirms savepoint rollback', async () => {
    const useCase = new RecordEventUseCase(
      new FixtureTransactions('rolled_back'),
      new FixtureRepository(),
    );

    await expect(useCase.execute(scope, binding, event)).resolves.toBe('failed_safe');
  });

  it('propagates fatal transaction loss without reporting successful diagnostics', async () => {
    const useCase = new RecordEventUseCase(
      new FixtureTransactions('fatal'),
      new FixtureRepository(),
    );

    await expect(useCase.execute(scope, binding, event)).rejects.toThrow('transaction poisoned');
  });
});

describe('malformed audit diagnostics containment', () => {
  it('rejects unsafe own fields without executing getters, coercion or persistence', async () => {
    const repository = new FixtureRepository();
    const useCase = new RecordEventUseCase(new FixtureTransactions('staged'), repository);
    let invoked = 0;
    const throwing = (): never => {
      invoked += 1;
      throw new Error('private');
    };
    const invalid = [
      Object.defineProperty({ ...event }, 'schemaVersion', { value: 2 }),
      Object.defineProperty({ ...event }, 'occurredAt', { value: 'x'.repeat(1000000) }),
      Object.defineProperty({ ...event }, 'occurredAt', { value: { toString: throwing } }),
      Object.defineProperty({ ...event }, 'id', { get: throwing }),
      new Proxy(event, { getOwnPropertyDescriptor: throwing }),
    ];

    for (const input of invalid) {
      await expect(useCase.execute(scope, binding, input)).resolves.toBe('invalid_input');
    }
    expect(invoked).toBe(1);
    expect(repository.rows).toEqual([]);
  });
});

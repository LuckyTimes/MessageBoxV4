import { DomainError } from '#shared/domain/domain-error';
import type {
  LockKey,
  LockPlan,
  SessionLockHandle,
  TransactionScope,
  TrustedTenantBinding,
} from './transaction-scope.js';

export type TransactionRequest = Readonly<{
  admission: unknown;
  operationId: string;
  locks: LockPlan;
  signal?: AbortSignal;
  timeoutMs?: number;
  lockWait?: 'nowait';
  dbOnlyAttempts?: 1 | 2 | 3;
}>;
export type SavepointResult<T> =
  Readonly<{ status: 'staged'; value: T }> | Readonly<{ status: 'rolled_back' }>;

export class TransactionBusyError extends DomainError {
  readonly code = 'TRANSACTION_BUSY';
  readonly kind = 'conflict';
  constructor() {
    super('Database operation is busy');
  }
}
export class DatabaseUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Database is unavailable');
  }
}
export class CommitUnknownError extends DomainError {
  readonly code = 'COMMAND_OUTCOME_UNKNOWN';
  readonly kind = 'conflict';
  constructor() {
    super('Command outcome is unknown');
  }
}
export abstract class TransactionRunner {
  abstract run<T>(
    request: TransactionRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T>;
  abstract withSessionLocks<T>(
    request: TransactionRequest,
    work: (handle: SessionLockHandle) => Promise<T>,
  ): Promise<T>;
  abstract runWithSessionLocks<T>(
    handle: SessionLockHandle,
    request: TransactionRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T>;
  abstract withSavepoint<T>(
    scope: TransactionScope,
    work: (child: TransactionScope) => Promise<T>,
  ): Promise<SavepointResult<T>>;
  abstract assertActive(scope: TransactionScope, required: LockKey): TrustedTenantBinding;
  abstract assertSessionActive(handle: SessionLockHandle): void;
}

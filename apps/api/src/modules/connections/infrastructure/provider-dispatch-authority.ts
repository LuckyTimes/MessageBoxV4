import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  LockPlan,
  SessionLockHandle,
  TransactionScope,
} from '#platform/database/transaction-scope';
import type { MessagingDispatchIssuer } from '../application/provider-outbound-registration.js';
import {
  CommittedDispatch,
  DispatchObservation,
  DispatchResultAuthorization,
  ProviderOutboundUnavailableError,
  type DispatchReadbackRecord,
  type DispatchResultReadback,
  type CheckedDispatchOutcome,
  type DispatchUnknownReason,
} from '../domain/provider-outbound.js';
import {
  captureDispatchReadback,
  captureResultReadback,
  captureBackendOutcome,
  requireDispatchCurrent,
} from './provider-outbound-validation.js';

class LocalDispatch extends CommittedDispatch {
  protected override readonly committedDispatch = true;
}
class LocalObservation extends DispatchObservation {
  protected override readonly dispatchObservation = true;
}
class LocalResultAuthorization extends DispatchResultAuthorization {
  protected override readonly dispatchResultAuthorization = true;
}
interface DispatchEntry {
  readonly handle: SessionLockHandle;
  readonly origin: DispatchReadbackRecord;
  readonly phase: 'sealed' | 'taken';
}
interface ResultEntry {
  readonly scope: TransactionScope;
  readonly rows: DispatchResultReadback;
}
function objectKey(value: unknown): object {
  if (typeof value !== 'object' || value === null) throw new ProviderOutboundUnavailableError();
  return value;
}
function requiredLocks(origin: DispatchReadbackRecord, result: boolean): LockPlan {
  const tenantId = origin.tenantId;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: origin.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: origin.subjectId,
      mode: result ? 'exclusive' : 'shared',
    },
    {
      rank: 40,
      namespace: 'messaging-message',
      tenantId,
      resourceId: origin.messageId,
      mode: result ? 'exclusive' : 'shared',
    },
    {
      rank: 50,
      namespace: 'messaging-outbox',
      tenantId,
      resourceId: origin.outboxId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-send-attempt',
      tenantId,
      resourceId: origin.attemptId,
      mode: 'exclusive',
    },
  ];
}

/** Owns process-local evidence only;047 owns actual SQL/actor permissions and durable claim CAS. */
@Injectable()
export class ProviderDispatchAuthority {
  private ownerRegistered = false;
  private readonly dispatches = new WeakMap<object, DispatchEntry>();
  private readonly admissions = new WeakMap<SessionLockHandle, Set<string>>();
  private readonly observations = new WeakMap<object, CheckedDispatchOutcome>();
  private readonly results = new WeakMap<object, ResultEntry>();
  constructor(private readonly transactions: TransactionRunner) {}

  registerOwner(): MessagingDispatchIssuer {
    if (this.ownerRegistered) throw new ProviderOutboundUnavailableError();
    this.ownerRegistered = true;
    const issuer: MessagingDispatchIssuer = {
      seal: (handle, readback) => this.seal(handle, readback),
      authorizeResult: (scope, rows) => this.authorizeResult(scope, rows),
    };
    return Object.freeze(issuer);
  }

  private seal(handle: SessionLockHandle, value: DispatchReadbackRecord): CommittedDispatch {
    this.transactions.assertSessionActive(handle);
    const origin = captureDispatchReadback(value);
    this.requireHandle(handle, origin);
    requireDispatchCurrent(origin);
    const used = this.admissions.get(handle) ?? new Set<string>();
    const keys = [
      origin.dispatchAdmissionId,
      origin.attemptId + ':' + origin.claimId + ':' + String(origin.claimRevision),
    ];
    if (keys.some((key) => used.has(key))) throw new ProviderOutboundUnavailableError();
    keys.forEach((key) => used.add(key));
    this.admissions.set(handle, used);
    const token = new LocalDispatch();
    Object.freeze(token);
    this.dispatches.set(token, Object.freeze({ handle, origin, phase: 'sealed' }));
    return token;
  }

  private requireHandle(handle: SessionLockHandle, origin: DispatchReadbackRecord): void {
    this.transactions.assertSessionActive(handle);
    if (handle.signal.aborted || handle.tenantId !== origin.tenantId)
      throw new ProviderOutboundUnavailableError();
    for (const lock of requiredLocks(origin, false)) {
      if (
        !handle.locks.some(
          (held) =>
            held.rank === lock.rank &&
            held.namespace === lock.namespace &&
            held.tenantId === lock.tenantId &&
            held.resourceId === lock.resourceId &&
            (held.mode === 'exclusive' || lock.mode === 'shared'),
        )
      )
        throw new ProviderOutboundUnavailableError();
    }
  }

  takeDispatch(handle: SessionLockHandle, token: unknown): DispatchReadbackRecord {
    const key = objectKey(token);
    const entry = this.dispatches.get(key);
    if (entry?.phase !== 'sealed') throw new ProviderOutboundUnavailableError();
    this.dispatches.delete(key);
    if (entry.handle !== handle) throw new ProviderOutboundUnavailableError();
    this.requireHandle(handle, entry.origin);
    requireDispatchCurrent(entry.origin);
    this.dispatches.set(key, Object.freeze({ ...entry, phase: 'taken' }));
    return entry.origin;
  }

  private takeInvocation(token: unknown): DispatchReadbackRecord {
    const key = objectKey(token);
    const entry = this.dispatches.get(key);
    if (entry?.phase !== 'taken') throw new ProviderOutboundUnavailableError();
    this.dispatches.delete(key);
    return entry.origin;
  }

  /** Only the owned registry/gateway calls this after its bound backend invocation. */
  recordInvocation(
    token: unknown,
    input: Readonly<{ runtimeEpoch: string; result: unknown }>,
  ): DispatchObservation {
    const origin = this.takeInvocation(token);
    return this.observe(origin, captureBackendOutcome(origin, input.runtimeEpoch, input.result));
  }

  recordFailure(token: unknown, reason: DispatchUnknownReason): DispatchObservation {
    const origin = this.takeInvocation(token);
    return this.observe(
      origin,
      Object.freeze({
        kind: 'unknown',
        providerKey: origin.providerKey,
        reason,
      }),
    );
  }

  private observe(
    origin: DispatchReadbackRecord,
    result: CheckedDispatchOutcome['result'],
  ): DispatchObservation {
    const token = new LocalObservation();
    Object.freeze(token);
    this.observations.set(token, Object.freeze({ origin, result }));
    return token;
  }

  private requireResultScope(scope: TransactionScope, origin: DispatchReadbackRecord): void {
    for (const lock of requiredLocks(origin, true)) {
      const binding = this.transactions.assertActive(scope, lock);
      if (binding.tenantId !== origin.tenantId || binding.actorId !== origin.actorId)
        throw new ProviderOutboundUnavailableError();
    }
  }

  private authorizeResult(
    scope: TransactionScope,
    value: DispatchResultReadback,
  ): DispatchResultAuthorization {
    const rows = captureResultReadback(value);
    this.requireResultScope(scope, rows.origin);
    const token = new LocalResultAuthorization();
    Object.freeze(token);
    this.results.set(token, Object.freeze({ scope, rows }));
    return token;
  }

  consumeResult(
    scope: TransactionScope,
    authorization: unknown,
    observation: unknown,
  ): CheckedDispatchOutcome {
    const authorizationKey = objectKey(authorization);
    const observationKey = objectKey(observation);
    const allowed = this.results.get(authorizationKey);
    const checked = this.observations.get(observationKey);
    if (!allowed || !checked) throw new ProviderOutboundUnavailableError();
    this.results.delete(authorizationKey);
    this.observations.delete(observationKey);
    if (
      allowed.scope !== scope ||
      JSON.stringify(allowed.rows.origin) !== JSON.stringify(checked.origin)
    )
      throw new ProviderOutboundUnavailableError();
    this.requireResultScope(scope, checked.origin);
    return checked;
  }
}

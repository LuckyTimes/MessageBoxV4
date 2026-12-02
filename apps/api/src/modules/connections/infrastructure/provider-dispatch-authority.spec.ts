import { afterEach, expect, it, vi } from 'vitest';
import { TransactionRunner, type SavepointResult } from '#platform/database/transaction-runner';
import type {
  LockKey,
  LockPlan,
  SessionLockHandle,
  TransactionScope,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';
import type { DispatchReadbackRecord } from '../domain/provider-outbound.js';
import { ProviderDispatchAuthority } from './provider-dispatch-authority.js';
import { nativeTargetFingerprint } from './provider-outbound-validation.js';

function sample(): DispatchReadbackRecord {
  const record: DispatchReadbackRecord = {
    protocol: 'messaging-dispatch-readback-v1',
    tenantId: id(1),
    actorId: id(2),
    authorityRevision: 'a'.repeat(64),
    authorityNotAfter: null,
    subjectId: id(3),
    conversationId: id(4),
    chatKind: 'direct',
    nativeTarget: {
      externalConversationId: '-9007199254740993',
      externalPeerId: '0009007199254740995@lid',
      chatKind: 'direct',
    },
    nativeTargetFingerprint: '0'.repeat(64),
    responsibilitySessionId: id(5),
    subjectVersion: 1,
    assignmentVersion: 2,
    dialogGeneration: 3,
    accountId: id(6),
    provider: 'telegram',
    nativeIdentityFingerprint: 'b'.repeat(64),
    accountGeneration: 4,
    configVersion: 5,
    resourceRevision: 6,
    outboxId: id(7),
    messageId: id(8),
    attemptId: id(9),
    attemptRevision: 7,
    providerKey: id(10),
    payloadFingerprint: 'c'.repeat(64),
    claimId: id(11),
    claimRevision: 8,
    leaseExpiresAt: '2099-01-01T00:00:00.000Z',
    attemptState: 'sending',
    dispatchAdmissionId: id(12),
    payload: { operation: 'message.text', text: 'literal\r\ntext' },
  };
  return { ...record, nativeTargetFingerprint: nativeTargetFingerprint(record) };
}
function id(value: number): string {
  return '00000000-0000-4000-8000-' + value.toString(16).padStart(12, '0');
}

class UnitTransactions extends TransactionRunner {
  private readonly handles = new WeakSet<object>();
  private readonly scopes = new WeakMap<object, TrustedTenantBinding>();
  handle(origin: DispatchReadbackRecord): SessionLockHandle {
    const handle = Object.freeze({
      tenantId: origin.tenantId,
      operationId: 'controlled-unit',
      locks: unitLocks(origin, false),
      signal: new AbortController().signal,
    });
    this.handles.add(handle);
    return handle;
  }
  scope(origin: DispatchReadbackRecord): TransactionScope {
    const scope = Object.freeze({
      tenantId: origin.tenantId,
      operationId: 'controlled-result',
      locks: unitLocks(origin, true),
    });
    this.scopes.set(scope, { tenantId: origin.tenantId, actorId: origin.actorId });
    return scope;
  }
  release(handle: SessionLockHandle): void {
    this.handles.delete(handle);
  }
  close(scope: TransactionScope): void {
    this.scopes.delete(scope);
  }
  override assertSessionActive(handle: SessionLockHandle): void {
    if (!this.handles.has(handle) || handle.signal.aborted) throw new Error('Inactive unit handle');
  }
  override assertActive(scope: TransactionScope, required: LockKey): TrustedTenantBinding {
    const binding = this.scopes.get(scope);
    if (
      !binding ||
      !scope.locks.some(
        (key) =>
          key.rank === required.rank &&
          key.namespace === required.namespace &&
          key.tenantId === required.tenantId &&
          key.resourceId === required.resourceId &&
          (key.mode === 'exclusive' || required.mode === 'shared'),
      )
    )
      throw new Error('Inactive or insufficient unit scope');
    return binding;
  }
  override run<T>(): Promise<T> {
    return Promise.reject(new Error('No unit SQL'));
  }
  override withSessionLocks<T>(): Promise<T> {
    return Promise.reject(new Error('No unit SQL'));
  }
  override runWithSessionLocks<T>(): Promise<T> {
    return Promise.reject(new Error('No unit SQL'));
  }
  override withSavepoint<T>(): Promise<SavepointResult<T>> {
    return Promise.reject(new Error('No unit SQL'));
  }
}
function unitLocks(origin: DispatchReadbackRecord, result: boolean): LockPlan {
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
function fixture() {
  const transactions = new UnitTransactions();
  const authority = new ProviderDispatchAuthority(transactions);
  const issuer = authority.registerOwner();
  const origin = sample();
  const handle = transactions.handle(origin);
  const rows = {
    origin,
    currentAttemptRevision: origin.attemptRevision,
    currentClaimRevision: origin.claimRevision,
  };
  return { transactions, authority, issuer, origin, handle, rows };
}

afterEach(() => {
  vi.restoreAllMocks();
});

it('T01 requires the single private owner and rejects forged or copied dispatch tokens', () => {
  const f = fixture();
  expect(() => f.authority.registerOwner()).toThrow();
  const token = f.issuer.seal(f.handle, f.origin);
  expect(() => f.authority.takeDispatch(f.handle, {})).toThrow();
  expect(() => f.authority.takeDispatch(f.handle, structuredClone(token))).toThrow();
  expect(f.authority.takeDispatch(f.handle, token)).toEqual(f.origin);
  expect(() => f.authority.takeDispatch(f.handle, token)).toThrow();
});
it('T02 binds the token to its genuine handle and rejects copied or released handles', () => {
  const f = fixture();
  const token = f.issuer.seal(f.handle, f.origin);
  expect(() => f.authority.takeDispatch({ ...f.handle }, token)).toThrow();
  const other = fixture();
  const released = other.issuer.seal(other.handle, other.origin);
  other.transactions.release(other.handle);
  expect(() => other.authority.takeDispatch(other.handle, released)).toThrow();
});
it('T03 prevents duplicate admission and attempt claims only within the controlled handle', () => {
  const f = fixture();
  f.issuer.seal(f.handle, f.origin);
  expect(() => f.issuer.seal(f.handle, f.origin)).toThrow();
  expect(() => f.issuer.seal(f.handle, { ...f.origin, dispatchAdmissionId: id(99) })).toThrow();
});
it('T04 denies expired authority before initiation and does not mutate an already sealed target', () => {
  const f = fixture();
  const raw = { ...f.origin, nativeTarget: { ...f.origin.nativeTarget } };
  const token = f.issuer.seal(f.handle, raw);
  raw.nativeTarget.externalPeerId = 'browser-target';
  expect(f.authority.takeDispatch(f.handle, token).nativeTarget).toEqual(f.origin.nativeTarget);
  const expired = fixture();
  expect(() =>
    expired.issuer.seal(expired.handle, {
      ...expired.origin,
      authorityNotAfter: '2000-01-01T00:00:00.000Z',
    }),
  ).toThrow();
});
it('T05 consumes authentic accepted evidence only with fresh same-scope and exact owner rows', () => {
  const f = fixture();
  const token = f.issuer.seal(f.handle, f.origin);
  f.authority.takeDispatch(f.handle, token);
  const observation = f.authority.recordInvocation(token, {
    runtimeEpoch: 'epoch',
    result: { kind: 'accepted', providerKey: f.origin.providerKey, externalId: 'native-id' },
  });
  const scope = f.transactions.scope(f.origin);
  const authorization = f.issuer.authorizeResult(scope, f.rows);
  expect(() =>
    f.authority.consumeResult(scope, structuredClone(authorization), observation),
  ).toThrow();
  expect(f.authority.consumeResult(scope, authorization, observation).result).toMatchObject({
    kind: 'accepted',
    externalId: 'native-id',
  });
  expect(() => f.authority.consumeResult(scope, authorization, observation)).toThrow();
});
it('T06 rejects a result after its scope closes and never treats a copied scope as genuine', () => {
  const f = fixture();
  const token = f.issuer.seal(f.handle, f.origin);
  f.authority.takeDispatch(f.handle, token);
  const observation = f.authority.recordFailure(token, 'provider_exception');
  const scope = f.transactions.scope(f.origin);
  expect(() => f.issuer.authorizeResult({ ...scope }, f.rows)).toThrow();
  const authorization = f.issuer.authorizeResult(scope, f.rows);
  f.transactions.close(scope);
  expect(() => f.authority.consumeResult(scope, authorization, observation)).toThrow();
});
it('T07 keeps an already observed result usable after the old lease and handle end', () => {
  const f = fixture();
  const token = f.issuer.seal(f.handle, f.origin);
  f.authority.takeDispatch(f.handle, token);
  const observation = f.authority.recordFailure(token, 'connection_lost');
  f.transactions.release(f.handle);
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2100-01-01T00:00:00.000Z'));
  const scope = f.transactions.scope(f.origin);
  const authorization = f.issuer.authorizeResult(scope, f.rows);
  expect(f.authority.consumeResult(scope, authorization, observation).result).toMatchObject({
    kind: 'unknown',
    reason: 'connection_lost',
  });
});
it('T08 rejects evidence correlated to another native target even under the same local conversation', () => {
  const f = fixture();
  const token = f.issuer.seal(f.handle, f.origin);
  f.authority.takeDispatch(f.handle, token);
  const observation = f.authority.recordFailure(token, 'provider_exception');
  const changed = {
    ...f.origin,
    nativeTarget: { ...f.origin.nativeTarget, externalPeerId: 'other' },
  };
  const origin = { ...changed, nativeTargetFingerprint: nativeTargetFingerprint(changed) };
  const scope = f.transactions.scope(origin);
  const authorization = f.issuer.authorizeResult(scope, { ...f.rows, origin });
  expect(() => f.authority.consumeResult(scope, authorization, observation)).toThrow();
});

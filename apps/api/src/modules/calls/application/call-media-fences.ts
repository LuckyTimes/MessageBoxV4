import { randomUUID } from 'node:crypto';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockKey, LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { CallDeniedError } from '../domain/call-control.js';
import {
  admitsCallMedia,
  bindCallMedia,
  matchesMediaCapability,
  matchesMediaOwner,
  type CallMediaTarget,
  type CurrentCallMedia,
} from '../domain/call-media.js';
import type { CallMediaAccess, CallMediaTransportAuthority } from './call-media-ports.js';
import {
  requirePinnedCallPeer,
  type CallAuthority,
  type CallClock,
  type CallStore,
} from './call-control-ports.js';

export type ControlPorts = Readonly<{
  authority: CallAuthority;
  store: Pick<CallStore, 'find'>;
  clock: CallClock;
}>;

export type MediaTransaction = <Value>(
  work: (scope: TransactionScope) => Promise<Value>,
) => Promise<Value>;

export type CallMediaTransactions = Pick<
  TransactionRunner,
  'withSessionLocks' | 'runWithSessionLocks' | 'assertActive' | 'assertSessionActive'
>;

export class CallMediaFences {
  constructor(
    private readonly transactions: CallMediaTransactions,
    private readonly calls: ControlPorts,
    private readonly authority: CallMediaTransportAuthority,
  ) {}

  authorized<Staged, Result>(
    input: CallMediaAccess,
    stage: (scope: TransactionScope, current: CurrentCallMedia) => Promise<Staged>,
    complete: (staged: Staged, commit: MediaTransaction) => Result | Promise<Result>,
  ): Promise<Result> {
    const access = Object.freeze({ ...input, context: Object.freeze({ ...input.context }) });
    const target = Object.freeze({
      tenantId: access.tenantId,
      accountId: access.context.account_id,
      subjectId: access.context.subject_id,
      conversationId: access.context.conversation_id,
      callId: access.context.call_id,
      transportEpoch: access.transportEpoch ?? '',
    });
    return this.withFence(
      access,
      target,
      async (scope) => {
        await access.revalidateMutation?.(scope);
        return stage(scope, await this.current(scope, target, access));
      },
      complete,
    );
  }

  withFence<Staged, Result>(
    access: Pick<CallMediaAccess, 'proof' | 'signal'>,
    target: CallMediaTarget,
    stage: (scope: TransactionScope) => Promise<Staged>,
    complete: (staged: Staged, commit: MediaTransaction) => Result | Promise<Result>,
  ): Promise<Result> {
    const request = {
      admission: access.proof,
      operationId: randomUUID(),
      locks: mediaLocks(target),
      ...(access.signal === undefined ? {} : { signal: access.signal }),
    };
    return this.transactions.withSessionLocks(request, async (handle) => {
      const commit: MediaTransaction = async (work) => {
        const result = await this.transactions.runWithSessionLocks(handle, request, (scope) => {
          if (scope.tenantId !== target.tenantId) throw new CallDeniedError();
          return work(scope);
        });
        this.transactions.assertSessionActive(handle);
        return result;
      };
      return complete(await commit(stage), commit);
    });
  }

  private async current(
    scope: TransactionScope,
    target: CallMediaTarget,
    access: CallMediaAccess,
  ): Promise<CurrentCallMedia> {
    const admitted = this.transactions.assertActive(scope, tenantLock(target.tenantId));
    if (admitted.tenantId !== target.tenantId || admitted.actorId !== access.actorId)
      throw new CallDeniedError();
    const call = await this.calls.store.find(scope, target.callId);
    if (!admitsCallMedia(call, target)) throw new CallDeniedError();
    const ingress = access.transportEpoch === undefined;
    if (!ingress) await this.requireTransportCapability(scope, access, target, call);
    // Use the MB4-063 authority lookup with the live revision. This does not execute the control command.
    const authority = await this.requireAuthority(scope, access, call);
    if (
      authority.provider !== call.provider ||
      call.direction !== access.context.direction ||
      !matchesMediaOwner(call.owner, authority.owner, access, access.context)
    )
      throw new CallDeniedError();
    await this.requireDialog(scope, access, authority, call);
    await requirePinnedCallPeer(authority, call);
    if (call.leaseUntil <= this.calls.clock.now()) throw new CallDeniedError();
    const currentTarget = ingress
      ? Object.freeze({ ...target, transportEpoch: 'call:' + String(call.leaseGeneration) })
      : target;
    return { target: currentTarget, call, binding: bindCallMedia(call, access.origin) };
  }

  private async requireAuthority(
    scope: TransactionScope,
    access: CallMediaAccess,
    call: CurrentCallMedia['call'],
  ) {
    try {
      return await this.calls.authority.require(scope, access.proof, {
        loginSessionHash: access.loginSessionHash,
        authKind: access.authKind,
        command: {
          ...access.context,
          action: 'renew',
          expected_revision: call.revision,
          idempotency_key: 'media-authority-read',
          muted: false,
        },
      });
    } catch (error) {
      if (
        access.transportEpoch === undefined &&
        error instanceof DomainError &&
        (error.kind === 'not_found' || error.kind === 'forbidden' || error.kind === 'conflict') &&
        error.code !== 'TRANSACTION_BUSY'
      )
        throw new CallDeniedError();
      throw error;
    }
  }

  private async requireDialog(
    scope: TransactionScope,
    access: CallMediaAccess,
    authority: Awaited<ReturnType<CallAuthority['require']>>,
    call: CurrentCallMedia['call'],
  ): Promise<void> {
    if (access.authKind !== 'dialog_iframe') return;
    if (access.authorizeDialog === undefined || authority.readPlan === undefined)
      throw new CallDeniedError();
    await access.authorizeDialog(scope, { call, readPlan: authority.readPlan });
  }

  private async requireTransportCapability(
    scope: TransactionScope,
    access: CallMediaAccess,
    target: CallMediaTarget,
    call: CurrentCallMedia['call'],
  ): Promise<void> {
    const capability = await this.authority.current(scope, access);
    if (
      !matchesMediaCapability(capability, target, access.context.direction, access.origin) ||
      capability.provider !== call.provider ||
      capability.accountGeneration !== call.owner.accountGeneration
    )
      throw new CallDeniedError();
  }
}

function tenantLock(tenantId: string): LockKey {
  return {
    rank: 10,
    namespace: 'tenant-authority',
    tenantId,
    resourceId: tenantId,
    mode: 'shared',
  };
}

function mediaLocks(target: CallMediaTarget): LockPlan {
  return [
    tenantLock(target.tenantId),
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId: target.tenantId,
      resourceId: target.accountId,
      mode: 'exclusive',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: target.tenantId,
      resourceId: target.subjectId,
      mode: 'exclusive',
    },
  ];
}

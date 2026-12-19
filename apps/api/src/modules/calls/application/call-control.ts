import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CallSessions, type CallSession } from './call-iframe-context.js';
import type { CallMediaHeaders } from './call-media-cabinet.js';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  type CallRecord,
  type CallEvidence,
  type CallTransition,
  CallDeniedError,
  CallConflictError,
  CallUnavailableError,
  prepareCall,
  transitionCall,
  requireCallOwner,
  applyCallEvidence,
  unknownCallEffect,
  terminalCall,
} from '../domain/call-control.js';

import {
  CallExecutionDependencies,
  boundedCall,
  callLocks,
  dbOnlyCallAction,
  observeDirectCall,
  requirePinnedCallPeer,
  type CallExecutionPorts,
  type CallCommand,
  type CurrentCallAuthority,
  type BoundCallDispatch,
} from './call-control-ports.js';
interface StagedCall extends CallTransition {
  readonly reconcile?: boolean;
  readonly dispatch?: BoundCallDispatch | undefined;
}
type Execution = CallSession &
  Readonly<{
    command: CallCommand;
    fingerprint: string;
    effectId: string;
  }>;
@Injectable()
export class CallControl {
  constructor(
    private readonly sessions: CallSessions,
    private readonly transactions: TransactionRunner,
    private readonly dependencies: CallExecutionDependencies,
  ) {}
  private get ports(): CallExecutionPorts {
    return this.dependencies.ports;
  }
  async execute(headers: CallMediaHeaders, input: CallCommand): Promise<CallRecord> {
    const command = Object.freeze({ ...input });
    return this.sessions.run(Object.freeze({ ...headers }), this.dbOnly(command), (session) =>
      this.run({
        ...session,
        command,
        fingerprint: createHash('sha256').update(JSON.stringify(command)).digest('hex'),
        effectId: randomUUID(),
      }),
    );
  }
  private async run(e: Execution): Promise<CallRecord> {
    const request = {
      admission: e.proof,
      operationId: e.effectId,
      locks: callLocks(e.tenantId, e.actorId, e.command),
      dbOnlyAttempts: 1 as const,
    };
    if (this.dbOnly(e.command)) {
      // These actions have no dispatch phase. Keep the mutation proof in one transaction scope.
      return this.transactions.run(request, async (scope) => (await this.stage(scope, e)).record);
    }
    return this.transactions.withSessionLocks(request, async (handle) => {
      const stage = await this.transactions.runWithSessionLocks(handle, request, (scope) =>
        this.stage(scope, e),
      );
      if (stage.effect === null && !stage.reconcile) return stage.record;
      // The durable pending identity already committed. A crash from here is reconciled, never redialled.
      let evidence: CallEvidence;
      try {
        const signal = AbortSignal.any([handle.signal, AbortSignal.timeout(2000)]);
        evidence = await boundedCall(
          stage.reconcile
            ? (stage.dispatch ?? this.ports.provider).reconcile(stage.record, signal)
            : this.control(stage, e.effectId, signal),
          signal,
        );
      } catch {
        return this.transactions.runWithSessionLocks(handle, request, async (scope) => {
          await this.current(scope, e);
          const unknown = unknownCallEffect(
            stage.record,
            stage.record.pendingEffectId ?? e.effectId,
          );
          await this.ports.store.save(scope, unknown);
          return unknown;
        });
      }
      return this.transactions.runWithSessionLocks(handle, request, async (scope) => {
        const authority = await this.current(scope, e);
        requireCallOwner(stage.record, authority.owner, this.ports.clock.now());
        const completed = applyCallEvidence(stage.record, evidence);
        await this.ports.store.save(scope, completed);
        return completed;
      });
    });
  }
  private dbOnly(command: CallCommand): boolean {
    return dbOnlyCallAction(command.action, this.ports.provider.bind !== undefined);
  }

  private async current(scope: TransactionScope, e: Execution): Promise<CurrentCallAuthority> {
    const authority = await this.ports.authority.require(scope, e.proof, {
      command: e.command,
      ...(await e.current(scope, e.command.subject_id)),
    });
    if (authority.owner.tenantId !== e.tenantId || authority.owner.actorId !== e.actorId)
      throw new CallDeniedError();
    return authority;
  }
  private async stage(scope: TransactionScope, e: Execution): Promise<StagedCall> {
    await e.revalidateMutation?.(scope);
    const authority = await this.current(scope, e);
    const previous = await this.ports.store.receipt(scope, e.actorId, e.command.idempotency_key);
    if (previous !== null) {
      if (previous.fingerprint !== e.fingerprint)
        throw new CallConflictError('IDEMPOTENCY_CONFLICT');
      const replay = await this.load(scope, previous.callId, e);
      requireCallOwner(replay, authority.owner, this.ports.clock.now());
      return { record: replay, effect: null };
    }
    const record =
      e.command.action === 'prepare'
        ? await this.prepare(scope, e, authority)
        : await this.load(scope, e.command.call_id ?? '', e);
    if (e.command.action !== 'prepare') await requirePinnedCallPeer(authority, record);
    const transition = await this.transition(scope, e, authority, record);
    const dispatch = await this.dispatch(scope, transition);
    await this.confirm(scope, e, authority, dispatch);
    const durable =
      transition.effect === null
        ? transition.record
        : unknownCallEffect(transition.record, e.effectId);
    await this.ports.store.save(scope, durable);
    await this.ports.store.accept(scope, {
      actorId: e.actorId,
      key: e.command.idempotency_key,
      fingerprint: e.fingerprint,
      callId: record.id,
    });
    return { ...transition, record: durable, dispatch };
  }
  private async confirm(
    scope: TransactionScope,
    e: Execution,
    authority: CurrentCallAuthority,
    dispatch?: BoundCallDispatch,
  ): Promise<void> {
    // Binding a native dispatch only selects the connector in this transaction.
    // Preparation and unbound providers may perform I/O and require a new selection.
    if (!dispatch || !authority.confirmBound) {
      await this.current(scope, e);
      return;
    }
    const login = await e.current(scope, e.command.subject_id);
    if (
      login.authKind !== authority.owner.authKind ||
      login.loginSessionHash !== authority.owner.loginSessionHash
    )
      throw new CallDeniedError();
    await authority.confirmBound();
  }

  private async transition(
    scope: TransactionScope,
    e: Execution,
    authority: CurrentCallAuthority,
    record: CallRecord,
  ): Promise<StagedCall> {
    const { action, expected_revision: expectedRevision, muted } = e.command;
    if (action === 'prepare') return { record, effect: null };
    if (action === 'reconcile') return this.reconciliation(record, authority, expectedRevision);
    if (action === 'mute' && record.native !== undefined) throw new CallUnavailableError();
    const transition = transitionCall({
      record,
      owner: authority.owner,
      action,
      expectedRevision,
      muted,
      now: this.ports.clock.now(),
      effectId: e.effectId,
      mediaReady:
        action === 'start' || action === 'answer'
          ? await this.ports.media.require(record, authority.owner, scope)
          : false,
    });
    if (action === 'cancel' && record.native !== undefined) {
      // Preserve the nonterminal state until the connector confirms release.
      return {
        effect: 'hangup',
        record: { ...record, revision: transition.record.revision, pendingEffectId: e.effectId },
      };
    }
    return transition;
  }

  private async prepare(
    scope: TransactionScope,
    e: Execution,
    authority: CurrentCallAuthority,
  ): Promise<CallRecord> {
    if (e.command.expected_revision !== 0) throw new CallConflictError('CALL_VERSION_CONFLICT');
    if (await this.ports.store.busy(scope, e.command.account_id))
      throw new CallConflictError('CALL_BUSY');
    const record = prepareCall({
      id: randomUUID(),
      owner: authority.owner,
      provider: authority.provider,
      accountId: e.command.account_id,
      subjectId: e.command.subject_id,
      conversationId: e.command.conversation_id,
      now: this.ports.clock.now(),
    });
    if (this.ports.provider.reserve !== undefined) {
      const reservation = { ...record, direction: e.command.direction };
      const key = createHash('sha256')
        .update(JSON.stringify([e.tenantId, e.actorId, e.command.idempotency_key]))
        .digest('hex');
      const signal = AbortSignal.timeout(2000);
      return boundedCall(
        this.ports.provider.reserve(scope, reservation, { authority, key }, signal),
        signal,
      );
    }
    if (e.command.direction === 'outgoing') {
      await observeDirectCall(this.ports.provider, record);
      return record;
    }
    const observed = await observeDirectCall(this.ports.provider, {
      ...record,
      direction: 'incoming',
    });
    if (!observed.incomingCall) throw new CallUnavailableError();
    return {
      ...record,
      direction: 'incoming',
      state: 'ringing',
      providerCallId: observed.incomingCall.providerCallId,
      lastEvidenceSequence: observed.incomingCall.sequence,
    };
  }
  private reconciliation(
    record: CallRecord,
    authority: CurrentCallAuthority,
    expectedRevision: number,
  ): StagedCall {
    if (record.revision !== expectedRevision) throw new CallConflictError('CALL_VERSION_CONFLICT');
    requireCallOwner(record, authority.owner, this.ports.clock.now());
    if (record.state !== 'unknown' || record.pendingEffectId === null)
      throw new CallConflictError('CALL_STATE_CONFLICT');
    return { record, effect: null, reconcile: true };
  }
  private control(stage: StagedCall, effectId: string, signal: AbortSignal): Promise<CallEvidence> {
    if (stage.effect === null) throw new CallUnavailableError();
    return (stage.dispatch ?? this.ports.provider).control(
      { record: stage.record, effect: stage.effect, effectId },
      signal,
    );
  }
  private async load(scope: TransactionScope, id: string, e: Execution): Promise<CallRecord> {
    const record = await this.ports.store.find(scope, id);
    if (
      record?.accountId !== e.command.account_id ||
      record.subjectId !== e.command.subject_id ||
      record.conversationId !== e.command.conversation_id
    )
      throw new CallDeniedError();
    return record;
  }
  private async dispatch(
    scope: TransactionScope,
    stage: StagedCall,
  ): Promise<BoundCallDispatch | undefined> {
    const { record } = stage;
    if (terminalCall(record)) return undefined;
    if (this.ports.provider.bind === undefined) {
      await observeDirectCall(this.ports.provider, record);
      return undefined;
    }
    if (stage.effect === null && !stage.reconcile) return undefined;
    const signal = AbortSignal.timeout(2000);
    return boundedCall(this.ports.provider.bind(scope, record, signal), signal);
  }
}

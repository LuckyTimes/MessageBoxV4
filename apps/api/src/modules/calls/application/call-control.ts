import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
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
  type CallExecutionPorts,
  type CallCommand,
  type CurrentCallAuthority,
} from './call-control-ports.js';
interface StagedCall extends CallTransition {
  readonly reconcile?: boolean;
}
interface Execution {
  readonly command: CallCommand;
  readonly proof: object;
  readonly intent: object;
  readonly loginSessionHash: string;
  readonly fingerprint: string;
  readonly effectId: string;
  readonly tenantId: string;
  readonly actorId: string;
}
@Injectable()
export class CallControl {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly dependencies: CallExecutionDependencies,
  ) {}
  private get ports(): CallExecutionPorts {
    return this.dependencies.ports;
  }
  async execute(headers: LocalMutationHeaders, input: CallCommand): Promise<CallRecord> {
    const command = Object.freeze({ ...input });
    const intent = await this.mutations.prepare(Object.freeze({ ...headers }));
    try {
      const binding = this.mutations.resolve(intent);
      if (typeof headers.cookie !== 'string') throw new CallDeniedError();
      const e: Execution = {
        command,
        intent,
        proof: this.mutations.proof(intent),
        ...binding,
        loginSessionHash: createHash('sha256').update(headers.cookie).digest('hex'),
        fingerprint: createHash('sha256').update(JSON.stringify(command)).digest('hex'),
        effectId: randomUUID(),
      };
      return await this.run(e);
    } finally {
      this.mutations.finish(intent);
    }
  }
  private async run(e: Execution): Promise<CallRecord> {
    const request = {
      admission: e.proof,
      operationId: e.effectId,
      locks: callLocks(e.tenantId, e.actorId, e.command),
      dbOnlyAttempts: 1 as const,
    };
    if (dbOnlyCallAction(e.command.action)) {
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
            ? this.ports.provider.reconcile(stage.record, signal)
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
  private async current(scope: TransactionScope, e: Execution): Promise<CurrentCallAuthority> {
    await this.mutations.revalidate(scope, e.intent);
    const authority = await this.ports.authority.require(scope, e.proof, {
      command: e.command,
      loginSessionHash: e.loginSessionHash,
    });
    if (authority.owner.tenantId !== e.tenantId || authority.owner.actorId !== e.actorId)
      throw new CallDeniedError();
    return authority;
  }
  private async stage(scope: TransactionScope, e: Execution): Promise<StagedCall> {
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
    await this.capability(record);
    const transition: StagedCall =
      e.command.action === 'prepare'
        ? { record, effect: null }
        : e.command.action === 'reconcile'
          ? this.reconciliation(record, authority, e.command.expected_revision)
          : transitionCall({
              record,
              owner: authority.owner,
              action: e.command.action,
              expectedRevision: e.command.expected_revision,
              now: this.ports.clock.now(),
              effectId: e.effectId,
              muted: e.command.muted,
              mediaReady:
                e.command.action === 'start' || e.command.action === 'answer'
                  ? await this.ports.media.require(record, authority.owner, scope)
                  : false,
            });
    await this.current(scope, e);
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
    return { ...transition, record: durable };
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
    if (e.command.direction === 'outgoing') return record;
    const observed = await this.observe({ ...record, direction: 'incoming' });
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
    return this.ports.provider.control(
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
  private async capability(record: CallRecord): Promise<void> {
    if (!terminalCall(record)) await this.observe(record);
  }
  private async observe(record: CallRecord) {
    const context = Object.freeze({
      tenantId: record.tenantId,
      accountId: record.accountId,
      conversationId: record.conversationId,
      provider: record.provider,
      direction: record.direction,
      accountGeneration: record.owner.accountGeneration,
    });
    const signal = AbortSignal.timeout(2000);
    const observed = await boundedCall(this.ports.provider.observe(context, signal), signal);
    if (
      Object.keys(context).some(
        (key) => Reflect.get(context, key) !== Reflect.get(observed.context, key),
      ) ||
      observed.chatKind !== 'direct' ||
      observed.support !== true ||
      !observed.connected
    )
      throw new CallUnavailableError();
    return observed;
  }
}

function dbOnlyCallAction(action: CallCommand['action']): boolean {
  return (
    action === 'prepare' ||
    action === 'renew' ||
    action === 'resume' ||
    action === 'claim' ||
    action === 'cancel'
  );
}

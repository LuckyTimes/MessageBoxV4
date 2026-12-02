import { Injectable } from '@nestjs/common';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import { ProviderDispatchFacade } from '../application/provider-dispatch.facade.js';
import type {
  CommittedDispatch,
  DispatchReadbackRecord,
  DispatchResult,
  DispatchResultAuthorization,
  DispatchObservation,
  CheckedDispatchOutcome,
} from '../domain/provider-outbound.js';
import type { ProviderOutboundBackend } from '../application/provider-outbound-registration.js';
import {
  CurrentOutboundAccounts,
  OutboundAdmissionError,
  type OutboundAccountCapture,
} from './provider-outbound-accounts.js';
import { CurrentOutboundSupport } from './provider-outbound-support.js';
import { CurrentProviderOutboundRegistration } from './provider-outbound-registration.js';
import { captureBackendOutcome, requireDispatchCurrent } from './provider-outbound-validation.js';

interface ReadyDispatch {
  readonly record: DispatchReadbackRecord;
  readonly account: OutboundAccountCapture;
  readonly backend: ProviderOutboundBackend;
  readonly epoch: string;
  readonly preparedAttachment:
    import('../domain/provider-outbound.js').NativePreparedAttachment | undefined;
}
const observationDeadlineMs = 2000;
@Injectable()
export class CurrentProviderDispatchGateway extends ProviderDispatchFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly accounts: CurrentOutboundAccounts,
    private readonly support: CurrentOutboundSupport,
    private readonly runtime: CurrentProviderOutboundRegistration,
  ) {
    super();
  }

  private active(
    handle: SessionLockHandle,
    record: DispatchReadbackRecord,
    signal: AbortSignal,
  ): void {
    this.transactions.assertSessionActive(handle);
    requireDispatchCurrent(record);
    if (signal.aborted || handle.signal.aborted) throw new OutboundAdmissionError('cancelled');
  }
  private async ready(
    request: TransactionRequest,
    handle: SessionLockHandle,
    record: DispatchReadbackRecord,
    signal: AbortSignal,
  ): Promise<ReadyDispatch> {
    this.active(handle, record, signal);
    const account = await this.transactions.runWithSessionLocks(handle, request, (scope) =>
      this.accounts.capture(scope, record),
    );
    const observation = await this.support.observe(account, record, signal);
    const backend = this.runtime.requireBackend(record.provider);
    const readiness = await this.bounded(
      (active) => backend.checkSendReadiness(account.route, record.payload.operation, active),
      AbortSignal.any([signal, handle.signal]),
    );
    if (
      readiness.kind !== 'ready' ||
      !readiness.runtimeEpoch ||
      !readiness.runtimeEpoch.isWellFormed() ||
      readiness.runtimeEpoch.includes('\0')
    )
      throw new OutboundAdmissionError('readiness_unknown');
    const preparedAttachment = await this.transactions.runWithSessionLocks(
      handle,
      request,
      async (scope) => {
        await this.support.finalChecked(scope, account, observation);
        return this.support.prepareAttachment(scope, record);
      },
    );
    this.active(handle, record, signal);
    if (this.runtime.requireBackend(record.provider) !== backend)
      throw new OutboundAdmissionError('stale_binding');
    return { record, account, backend, epoch: readiness.runtimeEpoch, preparedAttachment };
  }

  private async bounded<T>(
    work: (signal: AbortSignal) => Promise<T>,
    signal: AbortSignal,
  ): Promise<T> {
    const controller = new AbortController();
    const active = AbortSignal.any([signal, controller.signal]);
    let onAbort: () => void = () => undefined;
    const stopped = new Promise<never>((_resolve, reject) => {
      onAbort = () => {
        reject(new OutboundAdmissionError('provider_unavailable'));
      };
      active.addEventListener('abort', onAbort, { once: true });
    });
    const timer = setTimeout(() => {
      controller.abort();
    }, observationDeadlineMs);
    try {
      if (active.aborted) throw new OutboundAdmissionError('cancelled');
      return await Promise.race([work(active), stopped]);
    } finally {
      clearTimeout(timer);
      active.removeEventListener('abort', onAbort);
      controller.abort();
    }
  }

  private async send(
    token: CommittedDispatch,
    ready: ReadyDispatch,
    handle: SessionLockHandle,
    signal: AbortSignal,
  ): Promise<DispatchResult> {
    this.active(handle, ready.record, signal);
    try {
      const raw = await this.bounded(
        (active) =>
          ready.backend.send(
            ready.account.route,
            { ...ready.record, preparedAttachment: ready.preparedAttachment },
            ready.epoch,
            active,
          ),
        AbortSignal.any([signal, handle.signal, dispatchExpiry(ready.record)]),
      );
      const checked = captureBackendOutcome(ready.record, ready.epoch, raw);
      const observation =
        checked.kind === 'unknown'
          ? this.runtime.recordFailure(token, checked.reason)
          : this.runtime.recordInvocation(token, ready.backend, ready.epoch, checked);
      return { kind: checked.kind, observation };
    } catch {
      return {
        kind: 'unknown',
        observation: this.runtime.recordFailure(
          token,
          signal.aborted ? 'cancelled_after_invocation' : 'provider_exception',
        ),
      };
    }
  }

  async dispatch(
    request: TransactionRequest,
    handle: SessionLockHandle,
    committed: CommittedDispatch,
    signal: AbortSignal,
  ): Promise<DispatchResult> {
    let ready: ReadyDispatch;
    try {
      const record = this.runtime.takeDispatch(handle, committed);
      ready = await this.ready(request, handle, record, signal);
    } catch (error: unknown) {
      return {
        kind: 'not_initiated',
        reason: error instanceof OutboundAdmissionError ? error.reason : 'invalid_attestation',
      };
    }
    return this.send(committed, ready, handle, signal);
  }

  async consume(
    scope: TransactionScope,
    authorization: DispatchResultAuthorization,
    observation: DispatchObservation,
  ): Promise<CheckedDispatchOutcome> {
    return await Promise.resolve(this.runtime.consumeResult(scope, authorization, observation));
  }
}

function dispatchExpiry(record: DispatchReadbackRecord): AbortSignal {
  const expiry = Math.min(
    Date.parse(record.leaseExpiresAt),
    record.authorityNotAfter === null ? Infinity : Date.parse(record.authorityNotAfter),
  );
  return AbortSignal.timeout(Math.max(0, Math.floor(expiry - Date.now())));
}

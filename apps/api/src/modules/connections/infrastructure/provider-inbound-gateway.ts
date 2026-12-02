import { Injectable } from '@nestjs/common';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { SessionLockHandle } from '#platform/database/transaction-scope';
import { ProviderInboundFacade } from '../application/provider-inbound.facade.js';
import {
  ProviderInboundUnavailableError,
  type InboundOrigin,
  type InboundBatch,
  type InboundPolling,
  type InboundResume,
  type InboundAcknowledgement,
  type InboundAckResult,
  type InboundBatchView,
} from '../domain/provider-inbound.js';
import { CurrentInboundAccounts } from './provider-inbound-accounts.js';
import { ProviderInboundAuthority } from './provider-inbound-authority.js';
import { CurrentProviderInboundRegistration } from './provider-inbound-registration.js';
import { boundedInbound, requireInboundActive } from './provider-inbound-deadline.js';
import { fingerprint, parseAcknowledgement } from './provider-inbound-validation.js';
function captureRequest(request: TransactionRequest): TransactionRequest {
  return Object.freeze({
    ...request,
    dbOnlyAttempts: 1,
    locks: Object.freeze(request.locks.map((lock) => Object.freeze({ ...lock }))),
  });
}
@Injectable()
export class CurrentProviderInboundGateway extends ProviderInboundFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly accounts: CurrentInboundAccounts,
    private readonly authority: ProviderInboundAuthority,
    private readonly registry: CurrentProviderInboundRegistration,
  ) {
    super();
  }
  describe(batch: InboundBatch): InboundBatchView {
    return this.authority.describe(batch);
  }
  async poll(
    request: TransactionRequest,
    authorization: InboundPolling,
    resume: InboundResume | null,
    signal: AbortSignal,
  ): Promise<InboundBatch> {
    const admission = this.authority.takePoll(authorization);
    const captured = captureRequest(request);
    return this.transactions.withSessionLocks(captured, async (handle) => {
      const current = await this.transactions.runWithSessionLocks(handle, captured, (scope) =>
        this.accounts.captureService(
          scope,
          admission.rows.origin.accountId,
          captured.admission,
          'poll',
        ),
      );
      const origin = current.origin;
      this.requireOrigin(origin, admission.rows.origin);
      if (
        current.actorId !== admission.actorId ||
        Date.parse(admission.rows.leaseExpiresAt) <= Date.now()
      )
        throw new ProviderInboundUnavailableError();
      const backend = this.registry.requireBackend(origin.provider);
      const cursor = this.authority.resumeCursor(resume, origin);
      this.transactions.assertSessionActive(handle);
      const raw = await boundedInbound(AbortSignal.any([signal, handle.signal]), (active) =>
        backend.poll(origin, cursor, active),
      );
      const after = await this.transactions.runWithSessionLocks(handle, captured, (scope) =>
        this.accounts.captureService(scope, origin.accountId, captured.admission, 'poll'),
      );
      this.requireOrigin(after.origin, origin);
      this.transactions.assertSessionActive(handle);
      if (this.registry.requireBackend(origin.provider) !== backend)
        throw new ProviderInboundUnavailableError();
      return this.authority.record(admission, backend, { cursor, raw });
    });
  }
  async acknowledge(
    request: TransactionRequest,
    authorization: InboundAcknowledgement,
    signal: AbortSignal,
  ): Promise<InboundAckResult> {
    const state = this.authority.takeAcknowledgement(authorization);
    const captured = captureRequest(request);
    return this.transactions.withSessionLocks(captured, (handle) =>
      this.acknowledgeHeld(captured, handle, state, signal),
    );
  }
  async acknowledgeWithSession(
    request: TransactionRequest,
    handle: SessionLockHandle,
    authorization: InboundAcknowledgement,
    signal: AbortSignal,
  ): Promise<InboundAckResult> {
    const state = this.authority.takeAcknowledgement(authorization);
    return this.acknowledgeHeld(captureRequest(request), handle, state, signal);
  }
  private async acknowledgeHeld(
    captured: TransactionRequest,
    handle: SessionLockHandle,
    state: ReturnType<ProviderInboundAuthority['takeAcknowledgement']>,
    signal: AbortSignal,
  ): Promise<InboundAckResult> {
    const cursor = state.batch.page.next_cursor;
    const current = await this.transactions.runWithSessionLocks(handle, captured, (scope) =>
      this.accounts.captureService(scope, state.batch.origin.accountId, captured.admission, 'ack'),
    );
    this.requireOrigin(current.origin, state.batch.origin);
    if (
      current.actorId !== state.batch.actorId ||
      this.registry.requireBackend(current.origin.provider) !== state.backend
    )
      throw new ProviderInboundUnavailableError();
    this.transactions.assertSessionActive(handle);
    requireInboundActive(signal);
    if (Date.parse(state.rows.leaseExpiresAt) <= Date.now())
      throw new ProviderInboundUnavailableError();
    try {
      const raw = await boundedInbound(AbortSignal.any([signal, handle.signal]), (active) =>
        state.backend.acknowledge(current.origin, cursor, active),
      );
      const after = await this.transactions.runWithSessionLocks(handle, captured, (scope) =>
        this.accounts.captureService(scope, current.origin.accountId, captured.admission, 'ack'),
      );
      this.requireOrigin(after.origin, current.origin);
      this.transactions.assertSessionActive(handle);
      const sameBackend = this.registry.requireBackend(current.origin.provider) === state.backend;
      return Object.freeze({
        status: sameBackend && parseAcknowledgement(raw, cursor) ? 'acknowledged' : 'unknown',
        requestedCursor: cursor,
      });
    } catch {
      return Object.freeze({ status: 'unknown', requestedCursor: cursor });
    }
  }
  private requireOrigin(current: InboundOrigin, expected: InboundOrigin): void {
    if (fingerprint(current) !== fingerprint(expected)) throw new ProviderInboundUnavailableError();
  }
}

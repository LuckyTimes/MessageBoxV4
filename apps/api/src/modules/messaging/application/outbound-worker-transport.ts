import { OutboundWorkerAccount } from './outbound-worker-account.js';
import { OutboundWorkerPayload } from './outbound-worker-payload.js';
import { workerDispatchRecord } from './outbound-worker-record.js';
import { Injectable } from '@nestjs/common';
import {
  ProviderDispatchOwnerRegistration,
  ProviderDispatchFacade,
  type MessagingDispatchIssuer,
  type DispatchReadbackRecord,
  type DispatchObservation,
} from '#modules/connections';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { OutboundWorkerRows } from './outbound-worker.repository.js';

@Injectable()
export class OutboundWorkerTransport {
  private readonly issuer: MessagingDispatchIssuer;
  constructor(
    registration: ProviderDispatchOwnerRegistration,
    private readonly dispatches: ProviderDispatchFacade,
    private readonly accounts: OutboundWorkerAccount,
    private readonly payload: OutboundWorkerPayload,
  ) {
    this.issuer = registration.registerMessaging047();
  }
  async record(
    scope: TransactionScope,
    rows: OutboundWorkerRows,
    authorityRevision: string,
  ): Promise<DispatchReadbackRecord> {
    const { account, history } = await this.accounts.current(scope, rows);
    const payload = await this.payload.prepare(scope, rows);
    return workerDispatchRecord({ rows, account, history, authorityRevision, payload });
  }

  dispatch(
    request: TransactionRequest,
    handle: SessionLockHandle,
    record: DispatchReadbackRecord,
    signal: AbortSignal,
  ): Promise<import('#modules/connections').DispatchResult> {
    return this.dispatches.dispatch(request, handle, this.issuer.seal(handle, record), signal);
  }
  consume(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
    observation: DispatchObservation,
    claim: import('../domain/outbound-outbox.js').OutboundClaim,
  ): Promise<import('#modules/connections').CheckedDispatchOutcome> {
    const authorization = this.issuer.authorizeResult(scope, {
      origin: record,
      currentAttemptRevision: claim.attemptRevision,
      currentClaimRevision: claim.claimRevision,
    });
    return this.dispatches.consume(scope, authorization, observation);
  }
}

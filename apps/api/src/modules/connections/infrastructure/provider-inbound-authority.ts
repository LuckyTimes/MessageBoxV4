import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  MessagingInboxIssuer,
  ProviderInboundBackend,
} from '../application/provider-inbound.facade.js';
import {
  InboundPolling,
  type InboundPollReadback,
  InboundBatch,
  InboundResume,
  InboundAcknowledgement,
  ProviderInboundUnavailableError,
  type InboundOrigin,
  type InboundBatchView,
  type InboxCommittedReadback,
} from '../domain/provider-inbound.js';
import {
  capturePollReadback,
  captureInboundOrigin,
  captureCursor,
  captureInboundPage,
  captureInboxReadback,
  fingerprint,
} from './provider-inbound-validation.js';
class Polling extends InboundPolling {
  protected readonly inboundHandle = true as const;
}
class Batch extends InboundBatch {
  protected readonly inboundHandle = true as const;
}
class Resume extends InboundResume {
  protected readonly inboundHandle = true as const;
}
class Acknowledgement extends InboundAcknowledgement {
  protected readonly inboundHandle = true as const;
}
type PendingAck = Readonly<{
  batch: InboundBatchView;
  backend: ProviderInboundBackend;
  rows: InboxCommittedReadback;
}>;
function freezeHandle<T extends object>(handle: T): T {
  Object.freeze(handle);
  return handle;
}
@Injectable()
export class ProviderInboundAuthority {
  private readonly polls = new WeakMap<
    InboundPolling,
    Readonly<{ rows: InboundPollReadback; actorId: string }>
  >();
  private readonly batches = new WeakMap<
    InboundBatch,
    Readonly<{ view: InboundBatchView; backend: ProviderInboundBackend }>
  >();
  private readonly cursors = new WeakMap<
    InboundResume,
    Readonly<{ origin: InboundOrigin; cursor: string }>
  >();
  private readonly acknowledgements = new WeakMap<InboundAcknowledgement, PendingAck>();
  private readonly authorized = new WeakSet<InboundBatch>();
  private ownerRegistered = false;
  constructor(private readonly transactions: TransactionRunner) {}
  registerOwner(
    order: Pick<MessagingInboxIssuer, 'captureBoundary' | 'verifyCreation' | 'revalidateCreation'>,
  ): MessagingInboxIssuer {
    if (this.ownerRegistered) throw new ProviderInboundUnavailableError();
    this.ownerRegistered = true;
    return Object.freeze({
      ...order,
      authorizePoll: (scope: TransactionScope, raw: InboundPollReadback): InboundPolling => {
        const rows = capturePollReadback(raw);
        const actorId = this.requireScope(scope, rows.origin);
        const token = freezeHandle(new Polling());
        this.polls.set(token, Object.freeze({ rows, actorId }));
        return token;
      },
      resume: (origin: InboundOrigin, cursor: string): InboundResume => {
        const handle = freezeHandle(new Resume());
        this.cursors.set(
          handle,
          Object.freeze({ origin: captureInboundOrigin(origin), cursor: captureCursor(cursor) }),
        );
        return handle;
      },
      authorizeAcknowledgement: (
        scope: TransactionScope,
        batch: InboundBatch,
        rows: InboxCommittedReadback,
      ): InboundAcknowledgement => this.authorize(scope, batch, rows),
    });
  }
  takePoll(handle: InboundPolling): Readonly<{ rows: InboundPollReadback; actorId: string }> {
    const state = this.polls.get(handle);
    this.polls.delete(handle);
    if (!state || Date.parse(state.rows.leaseExpiresAt) <= Date.now())
      throw new ProviderInboundUnavailableError();
    return state;
  }
  private requireScope(scope: TransactionScope, origin: InboundOrigin): string {
    let actorId: string | undefined;
    for (const key of [
      { rank: 10 as const, namespace: 'tenant-authority', resourceId: origin.tenantId },
      { rank: 20 as const, namespace: 'connections-account', resourceId: origin.accountId },
    ]) {
      const binding = this.transactions.assertActive(scope, {
        ...key,
        tenantId: origin.tenantId,
        mode: 'shared',
      });
      if (
        binding.tenantId !== origin.tenantId ||
        (actorId !== undefined && binding.actorId !== actorId)
      )
        throw new ProviderInboundUnavailableError();
      actorId = binding.actorId;
    }
    if (!actorId) throw new ProviderInboundUnavailableError();
    return actorId;
  }
  resumeCursor(handle: InboundResume | null, origin: InboundOrigin): string | null {
    if (handle === null) return null;
    const state = this.cursors.get(handle);
    this.cursors.delete(handle);
    if (!state || fingerprint(state.origin) !== fingerprint(origin))
      throw new ProviderInboundUnavailableError();
    return state.cursor;
  }
  record(
    admission: Readonly<{ rows: InboundPollReadback; actorId: string }>,
    backend: ProviderInboundBackend,
    input: Readonly<{ cursor: string | null; raw: unknown }>,
  ): InboundBatch {
    const origin = admission.rows.origin;
    const page = captureInboundPage(input.raw, origin);
    const values = Object.freeze({
      origin: captureInboundOrigin(origin),
      actorId: admission.actorId,
      claimId: admission.rows.claimId,
      claimRevision: admission.rows.claimRevision,
      leaseExpiresAt: admission.rows.leaseExpiresAt,
      requestedCursor: input.cursor,
      page,
    });
    const view = Object.freeze({
      ...values,
      fingerprint: fingerprint(['messagebox-inbox-batch-v1', values]),
    });
    const handle = freezeHandle(new Batch());
    this.batches.set(handle, Object.freeze({ view, backend }));
    return handle;
  }
  describe(handle: InboundBatch): InboundBatchView {
    const batch = this.batches.get(handle);
    if (!batch) throw new ProviderInboundUnavailableError();
    return batch.view;
  }
  creationBatch(
    handle: InboundBatch,
    backend: ProviderInboundBackend,
    actorId: string,
  ): InboundBatchView {
    const batch = this.batches.get(handle);
    if (
      batch?.backend !== backend ||
      batch.view.actorId !== actorId ||
      this.authorized.has(handle) ||
      Date.parse(batch.view.leaseExpiresAt) <= Date.now()
    )
      throw new ProviderInboundUnavailableError();
    return batch.view;
  }
  private authorize(
    scope: TransactionScope,
    handle: InboundBatch,
    raw: InboxCommittedReadback,
  ): InboundAcknowledgement {
    const batch = this.batches.get(handle);
    if (!batch || this.authorized.has(handle)) throw new ProviderInboundUnavailableError();
    if (this.requireScope(scope, batch.view.origin) !== batch.view.actorId)
      throw new ProviderInboundUnavailableError();
    const rows = captureInboxReadback(raw, batch.view);
    const authorization = freezeHandle(new Acknowledgement());
    this.acknowledgements.set(
      authorization,
      Object.freeze({ batch: batch.view, backend: batch.backend, rows }),
    );
    this.authorized.add(handle);
    return authorization;
  }
  takeAcknowledgement(handle: InboundAcknowledgement): PendingAck {
    const state = this.acknowledgements.get(handle);
    this.acknowledgements.delete(handle);
    if (!state || Date.parse(state.rows.leaseExpiresAt) <= Date.now())
      throw new ProviderInboundUnavailableError();
    return state;
  }
}

import { Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type {
  MessagingRealtimeJournal,
  MessagingRealtimeWorkerSource,
  RealtimeSubscriptionDelivery,
  RealtimeWorkerGrant,
} from '#modules/messaging';

type Publication = Readonly<{
  channel: string;
  deduplicationKey: string;
  hint: Readonly<{ refresh: true; access_revision: string }>;
}>;

export interface RealtimeLocalBroker {
  /** Resolution acknowledges the hint. Abort must settle the outstanding call and stop its I/O. */
  publish(publication: Publication, signal: AbortSignal): Promise<void>;
}

type Delivery = Readonly<{ tenantId: string; channel: string; eventId: string }>;

export interface RealtimeDeliveryStore {
  claim(
    delivery: Delivery,
    initialObservation: string,
  ): Promise<Readonly<{ kind: 'claimed'; lease: object }> | Readonly<{ kind: 'handled' | 'busy' }>>;
  prepare(
    lease: object,
    observation: string,
  ): Promise<
    Readonly<{ kind: 'unchanged' }> | Readonly<{ kind: 'publish'; deduplicationKey: string }>
  >;
  requireCurrent(lease: object): Promise<void>;
  complete(lease: object): Promise<void>;
  defer(lease: object): Promise<void>;
}

type Sweep =
  Readonly<{ kind: 'scanned'; afterEventId: string | null }> | Readonly<{ kind: 'retry' }>;
interface Work {
  readonly grant: RealtimeWorkerGrant;
  readonly cancel: AbortController;
  readonly store: RealtimeDeliveryStore;
  afterEventId: string | null;
}

type BrokerAttempt = Readonly<{ lease: object; publication: Publication; claimedSince: number }>;

// Local scheduling parameters reuse storage B's minimum retry delay and lease window.
const minimumRetryDelayMs = 250;
const storageLeaseMs = 30_000;

export class PublishRealtimeHintsUseCase {
  constructor(
    private readonly journal: MessagingRealtimeJournal,
    private readonly broker: RealtimeLocalBroker,
  ) {}

  async execute(work: Work): Promise<Sweep> {
    const { grant, afterEventId, cancel } = work;
    cancel.signal.throwIfAborted();
    const { delivery, page } = await grant.withCurrent(async (scope, delivery) => ({
      delivery,
      page: await this.journal.page(scope, afterEventId),
    }));

    cancel.signal.throwIfAborted();
    const [eventId] = page.eventIds;
    if (eventId === undefined) return { kind: 'scanned', afterEventId: null };
    if (!(await this.deliver(work, delivery, eventId))) return { kind: 'retry' };
    return {
      kind: 'scanned',
      afterEventId: page.eventIds.length > 1 ? eventId : page.afterEventId,
    };
  }

  private async deliver(
    work: Work,
    { channel, tenantId, accessRevision, initialObservation }: RealtimeSubscriptionDelivery,
    eventId: string,
  ): Promise<boolean> {
    const { grant, store, cancel } = work;
    const claimedSince = performance.now();
    const claim = await store.claim({ channel, tenantId, eventId }, initialObservation);
    if (claim.kind !== 'claimed') return claim.kind === 'handled';

    cancel.signal.throwIfAborted();
    const { lease } = claim;
    const observation = await grant.observe();
    cancel.signal.throwIfAborted();
    const prepared = await store.prepare(lease, observation);
    if (prepared.kind === 'publish') {
      const publication = Object.freeze({
        channel,
        deduplicationKey: prepared.deduplicationKey,
        hint: Object.freeze({ refresh: true, access_revision: accessRevision } as const),
      });
      if (!(await this.publish(work, { lease, publication, claimedSince }))) return false;
    }
    cancel.signal.throwIfAborted();
    await store.complete(lease);
    return true;
  }

  private async publish(
    { grant, store, cancel }: Work,
    { lease, publication, claimedSince }: BrokerAttempt,
  ): Promise<boolean> {
    cancel.signal.throwIfAborted();
    await store.requireCurrent(lease);
    await grant.checkpoint();
    cancel.signal.throwIfAborted();

    const remaining = Math.floor(
      Math.min(storageLeaseMs - (performance.now() - claimedSince), grant.expiresAt - Date.now()),
    );
    if (remaining <= 0) return false;
    const deadline = AbortSignal.timeout(remaining);
    const signal = AbortSignal.any([cancel.signal, deadline]);
    const acknowledged = await this.acknowledged(publication, signal);

    cancel.signal.throwIfAborted();
    await grant.checkpoint();
    cancel.signal.throwIfAborted();
    if (acknowledged && performance.now() - claimedSince < storageLeaseMs) return true;
    await store.defer(lease);
    return false;
  }

  private async acknowledged(publication: Publication, signal: AbortSignal): Promise<boolean> {
    try {
      await this.broker.publish(publication, signal);
      return !signal.aborted;
    } catch {
      // An absent ACK is retryable with the same persisted key while the grant remains current.
      return false;
    }
  }
}

export abstract class RealtimeLocalWorker {
  /** Permanently fence new work, cancel outstanding broker I/O, and wait for the sweep to settle. */
  abstract freeze(): Promise<void>;
}

type CreateStore = (grant: RealtimeWorkerGrant, signal: AbortSignal) => RealtimeDeliveryStore;

export class ScheduledRealtimeWorker
  extends RealtimeLocalWorker
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ScheduledRealtimeWorker.name);
  private readonly grants = new Map<object, Work>();
  private timer: NodeJS.Timeout | undefined;
  private inFlight: Promise<void> | undefined;
  private frozen = false;

  constructor(
    private readonly source: MessagingRealtimeWorkerSource,
    private readonly publisher: PublishRealtimeHintsUseCase,
    private readonly createStore: CreateStore,
  ) {
    super();
  }

  onModuleInit(): void {
    this.source.register({
      onGrant: (grant) => {
        this.admit(grant);
      },
      onRetire: (handle) => {
        this.retire(handle);
      },
    });
  }

  onModuleDestroy(): Promise<void> {
    return this.freeze();
  }

  async freeze(): Promise<void> {
    this.frozen = true;
    clearTimeout(this.timer);
    this.timer = undefined;
    for (const work of this.grants.values()) work.cancel.abort();
    this.grants.clear();
    await this.inFlight;
  }

  private admit(grant: RealtimeWorkerGrant): void {
    if (this.frozen || this.grants.has(grant.handle) || grant.expiresAt <= Date.now()) return;
    const cancel = new AbortController();
    this.grants.set(grant.handle, {
      grant,
      cancel,
      store: this.createStore(grant, cancel.signal),
      afterEventId: null,
    });
    this.schedule();
  }

  private retire(handle: object): void {
    this.grants.get(handle)?.cancel.abort();
    this.grants.delete(handle);
    if (this.grants.size > 0) return;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private schedule(): void {
    if (this.frozen || this.timer || this.inFlight || this.grants.size === 0) return;
    this.timer = setTimeout(() => {
      this.tick();
    }, minimumRetryDelayMs);
    this.timer.unref();
  }

  private tick(): void {
    this.timer = undefined;
    const work = this.grants.values().next().value;
    if (this.frozen || !work) return;

    const { handle, expiresAt } = work.grant;
    if (expiresAt <= Date.now()) {
      this.retire(handle);
      this.schedule();
      return;
    }
    this.inFlight = this.sweep(work).finally(() => {
      // Rotate after one event so grants admitted during I/O get the next turn.
      if (this.grants.get(handle) === work) {
        this.grants.delete(handle);
        this.grants.set(handle, work);
      }
      this.inFlight = undefined;
      this.schedule();
    });
  }

  private async sweep(work: Work): Promise<void> {
    try {
      const result = await this.publisher.execute(work);
      if (result.kind === 'scanned') work.afterEventId = result.afterEventId;
    } catch {
      if (!work.cancel.signal.aborted) this.logger.warn('Realtime delivery sweep failed.');
    }
  }
}

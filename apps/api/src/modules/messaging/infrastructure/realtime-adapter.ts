import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { and, asc, eq, gt } from 'drizzle-orm';
import {
  LocalCookieAuthenticationFacade,
  LocalMutationSessionFacade,
  LocalOriginalSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { TenantDatabase } from '#platform/database/transaction';
import { FullSubscription } from '../application/cabinet-realtime-subscriptions.js';
import { RealtimeControlSessions, type RealtimeSubscriptions } from '../application/realtime.js';
import {
  MessagingRealtimeJournal,
  MessagingRealtimeWorkerSource,
  type CurrentWork,
  type GrantLifecycle,
  type RealtimeWorkerConsumer,
  type RealtimeWorkerGrant,
  type RealtimeWorkerLifecycle,
  type RealtimeJournalPage,
  type RealtimeSubscriptionDelivery,
} from '../application/realtime-worker-source.js';
import {
  isRealtimeDenial,
  RealtimeBrokerUnavailableError,
  type RealtimeControlGrant,
  type RealtimeBroker,
  type RealtimeDeliveryStore,
  type RealtimeLease,
  type RealtimePublication,
  type RealtimeCabinetSession,
} from '../domain/realtime.js';
import type { SessionStateReader } from '../application/session-state.facade.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';

export { ProcessRealtimeControlProofs } from '../application/realtime-worker-source.js';

const pageSize = 32;

export class PostgresMessagingRealtimeJournal extends MessagingRealtimeJournal {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly database: TenantDatabase,
  ) {
    super();
  }

  async page(scope: TransactionScope, afterEventId: string | null): Promise<RealtimeJournalPage> {
    const tenantId = scope.tenantId;
    const rows = await this.connection(scope)
      .select({ id: messagingChangeIntents.id })
      .from(messagingChangeIntents)
      .where(
        and(
          eq(messagingChangeIntents.tenantId, tenantId),
          afterEventId === null ? undefined : gt(messagingChangeIntents.id, afterEventId),
        ),
      )
      .orderBy(asc(messagingChangeIntents.id))
      .limit(pageSize + 1);
    this.connection(scope);
    const eventIds = Object.freeze(rows.slice(0, pageSize).map(({ id }) => id));
    // This key only traverses one sweep. It cannot acknowledge or skip a late commit.
    return { eventIds, afterEventId: rows.length > pageSize ? (eventIds.at(-1) ?? null) : null };
  }

  private connection(scope: TransactionScope) {
    const tenantId = scope.tenantId;
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

export class LocalRealtimeControlSessions extends RealtimeControlSessions {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly originals: LocalOriginalSessionFacade,
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }

  async verify(headers: LocalMutationHeaders): Promise<RealtimeCabinetSession> {
    if ('cabinet' in headers && headers.cabinet instanceof FullSubscription)
      return headers.cabinet.verify(this.transactions);
    const transport = Object.freeze({ ...headers });
    const intent = await this.mutations.prepare(transport);
    try {
      const proof = this.mutations.proof(intent);
      const { tenantId } = this.mutations.resolve(intent);
      const reference = await this.transactions.run(
        {
          admission: proof,
          operationId: 'realtime:control-session',
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId,
              resourceId: tenantId,
              mode: 'shared',
            },
          ],
        },
        (scope) => this.originals.capture(scope, proof),
      );
      // The mutation proof belongs to one transaction. The same verified cookie
      // supplies the reusable read proof for the independent owning read plans.
      return {
        proof: await this.cookies.verify(transport),
        sessionId: reference.sessionId,
        tenantId: reference.tenantId,
        actorId: reference.userId,
        binding: reference.integrity,
        expiresAt: Date.parse(reference.expiresAt),
      };
    } finally {
      this.mutations.finish(intent);
    }
  }
}

function workerObservation(fingerprint: string): string {
  return createHash('sha256').update(fingerprint).digest('base64url');
}

export class ProcessRealtimeWorkerSource
  extends MessagingRealtimeWorkerSource
  implements RealtimeWorkerLifecycle
{
  private readonly logger = new Logger(ProcessRealtimeWorkerSource.name);
  private consumer: RealtimeWorkerConsumer | undefined;

  constructor(
    private readonly subscriptions: RealtimeSubscriptions,
    private readonly states: SessionStateReader,
  ) {
    super();
  }

  register(consumer: RealtimeWorkerConsumer): void {
    if (this.consumer) throw new Error('A realtime worker consumer is already registered.');
    this.consumer = consumer;
  }

  get connected(): boolean {
    return this.consumer !== undefined;
  }

  lifecycle(
    session: RealtimeCabinetSession,
    grant: RealtimeControlGrant,
    requireLive: () => void,
    retire: () => void,
  ): GrantLifecycle | undefined {
    const consumer = this.consumer;
    if (!consumer) return;

    const capability = this.capability(session, grant, requireLive, retire);
    return {
      admit: () => {
        consumer.onGrant(capability);
      },
      retire: () => {
        try {
          consumer.onRetire(capability.handle);
        } catch {
          this.logger.error('Realtime worker retirement callback failed.');
        }
      },
    };
  }

  private capability(
    { proof }: RealtimeCabinetSession,
    { subscription: handle, expiresAt }: RealtimeControlGrant,
    requireLive: () => void,
    retire: () => void,
  ): RealtimeWorkerGrant {
    const withCurrent = <T>(work: CurrentWork<T>) =>
      this.withCurrent({ handle, proof }, work, { requireLive, retire });
    const checkpoint = () => withCurrent(() => Promise.resolve());
    return Object.freeze({
      handle,
      expiresAt,
      // Observation validates history. Fence the live scope around broker I/O without
      // holding a second page read against the cabinet snapshot triggered by the hint.
      checkpoint,
      withCurrent,
      observe: async () => {
        await checkpoint();
        try {
          const observation = await this.subscriptions.observe(handle, 'require');
          await checkpoint();
          return workerObservation(observation);
        } catch (error: unknown) {
          if (isRealtimeDenial(error)) retire();
          throw error;
        }
      },
      confirmCurrent: async () => {
        requireLive();
        try {
          await this.subscriptions.confirm(handle, proof, this.states, requireLive);
          requireLive();
        } catch (error: unknown) {
          if (isRealtimeDenial(error)) retire();
          throw error;
        }
      },
    });
  }
  private async withCurrent<T>(
    { handle, proof }: Readonly<{ handle: object; proof: object }>,
    work: CurrentWork<T>,
    { requireLive, retire }: Readonly<{ requireLive: () => void; retire: () => void }>,
  ): Promise<T> {
    const workState = { failed: false };
    try {
      requireLive();
      const result = await this.subscriptions.withConfirmed(
        handle,
        proof,
        this.states,
        async (scope, delivery) => {
          requireLive();
          let value: T;
          try {
            const initialObservation = workerObservation(delivery.initialObservation);
            value = await work(scope, { ...delivery, initialObservation });
          } catch (error: unknown) {
            workState.failed = true;
            throw error;
          }
          requireLive();
          return value;
        },
      );
      requireLive();
      return result;
    } catch (error: unknown) {
      if (!workState.failed && isRealtimeDenial(error)) retire();
      throw error;
    }
  }
}

export type RealtimeSweep =
  Readonly<{ kind: 'scanned'; afterEventId: string | null }> | Readonly<{ kind: 'retry' }>;

export class PublishRealtimeHints {
  constructor(
    private readonly subscriptions: RealtimeSubscriptions,
    private readonly journal: MessagingRealtimeJournal,
    private readonly deliveries: RealtimeDeliveryStore,
    private readonly broker: RealtimeBroker,
  ) {}

  async execute(subscription: object, afterEventId: string | null): Promise<RealtimeSweep> {
    const { delivery, page } = await this.subscriptions.current(
      subscription,
      async (scope, delivery) => ({ delivery, page: await this.journal.page(scope, afterEventId) }),
    );
    // The journal transaction is over before a claim or any broker I/O.
    for (const eventId of page.eventIds) {
      if ((await this.deliver(subscription, delivery, eventId)) === 'retry')
        return { kind: 'retry' };
    }
    return { kind: 'scanned', afterEventId: page.afterEventId };
  }

  private async deliver(
    subscription: object,
    delivery: RealtimeSubscriptionDelivery,
    eventId: string,
  ) {
    const { channel, accessRevision, tenantId, initialObservation } = delivery;
    const claim = await this.deliveries.claim({ tenantId, channel, eventId }, initialObservation);
    if (claim.kind !== 'claimed') return claim.kind === 'busy' ? 'retry' : 'handled';
    const { lease } = claim;
    const observation = await this.subscriptions.observe(subscription);
    const prepared = await this.deliveries.prepare(lease, observation);
    if (prepared.kind === 'publish') {
      const publication = Object.freeze({
        channel,
        deduplicationKey: prepared.deduplicationKey,
        hint: Object.freeze({ refresh: true, access_revision: accessRevision } as const),
      });
      if ((await this.publish(subscription, lease, publication)) === 'retry') return 'retry';
    }
    await this.deliveries.complete(lease);
    return 'handled';
  }

  private async publish(
    subscription: object,
    lease: RealtimeLease,
    publication: RealtimePublication,
  ) {
    await this.deliveries.requireCurrent(lease);
    await this.subscriptions.checkpoint(subscription);
    try {
      await this.broker.publish(publication);
    } catch (error: unknown) {
      if (!(error instanceof RealtimeBrokerUnavailableError)) throw error;
      await this.deliveries.defer(lease);
      return 'retry';
    }
    await this.subscriptions.checkpoint(subscription);
    return 'published';
  }
}

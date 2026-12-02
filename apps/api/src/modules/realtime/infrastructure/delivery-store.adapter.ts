import { randomBytes, randomUUID } from 'node:crypto';
import { and, eq, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import {
  DatabaseUnavailableError,
  TransactionBusyError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { TenantDatabase } from '#platform/database/transaction';
import {
  realtimeDeliveryReceipts as receipts,
  realtimeObservations as observations,
} from './persistence/realtime.table.js';

type Channel = Readonly<{ tenantId: string; channel: string }>;
type Delivery = Channel & Readonly<{ eventId: string }>;
type Lease = Delivery & Readonly<{ token: string }>;
type Claim = Readonly<{ kind: 'claimed'; lease: object }> | Readonly<{ kind: 'handled' | 'busy' }>;
type Preparation =
  Readonly<{ kind: 'unchanged' }> | Readonly<{ kind: 'publish'; deduplicationKey: string }>;
type TenantConnection = ReturnType<TenantDatabase['resolve']>;
type CurrentDelivery = Channel & Readonly<{ initialObservation: string }>;

/** Supplied by the owner of one live subscription; resolves only after commit. */
export type CurrentRealtimeDelivery = <T>(
  work: (scope: TransactionScope, current: CurrentDelivery) => Promise<T>,
) => Promise<T>;

const clock = sql`clock_timestamp()`;
const producer = 'messaging';
const releaseLease = {
  leaseToken: null,
  leaseEventId: null,
  leaseExpiresAt: null,
  leasePrepared: false,
  updatedAt: clock,
};

function byChannel({ tenantId, channel }: Channel) {
  return and(eq(observations.tenantId, tenantId), eq(observations.channel, channel));
}

function fenced(lease: Lease) {
  return and(
    byChannel(lease),
    eq(observations.leaseToken, lease.token),
    eq(observations.leaseEventId, lease.eventId),
    gt(observations.leaseExpiresAt, clock),
  );
}

function requireOne(rows: readonly unknown[]): void {
  if (rows.length !== 1) throw new TransactionBusyError();
}

function publicationKey(
  {
    confirmed,
    pending,
    key,
  }: Readonly<{ confirmed: string; pending: string | null; key: string | null }>,
  observation: string,
): string | null {
  if (key === null && confirmed === observation) return null;
  if (pending === observation && key !== null) return key;
  return randomBytes(32).toString('base64url');
}

export class PostgresRealtimeDeliveryStore {
  private readonly leases = new WeakMap<object, Lease>();

  constructor(
    private readonly transactions: TransactionRunner,
    private readonly database: TenantDatabase,
    private readonly current: CurrentRealtimeDelivery,
  ) {}

  async claim(delivery: Delivery, initialObservation: string): Promise<Claim> {
    const key = Object.freeze({ ...delivery });
    const claim = await this.current(async (scope, current) => {
      if (current.initialObservation !== initialObservation) throw new DatabaseUnavailableError();
      const db = this.connection(scope, current, key);
      const { tenantId, channel, eventId } = key;
      await db
        .insert(observations)
        .values({ id: randomUUID(), tenantId, channel, observation: initialObservation })
        .onConflictDoNothing({ target: [observations.tenantId, observations.channel] });
      const locked = await db
        .select({ id: observations.id })
        .from(observations)
        .where(byChannel(key))
        .for('update');
      requireOne(locked);
      const handled = await db
        .select({ id: receipts.id })
        .from(receipts)
        .where(
          and(
            eq(receipts.tenantId, tenantId),
            eq(receipts.channel, channel),
            eq(receipts.producer, producer),
            eq(receipts.eventId, eventId),
          ),
        );
      if (handled.length > 0) return { kind: 'handled' } as const;
      return this.claimLease(db, key, eventId);
    });
    if (claim.kind !== 'claimed') return claim;
    const lease = Object.freeze({});
    this.leases.set(lease, Object.freeze({ ...key, token: claim.token }));
    return { kind: 'claimed', lease } as const;
  }

  async prepare(handle: object, observation: string): Promise<Preparation> {
    const lease = this.lease(handle);
    return this.current(async (scope, current) => {
      const db = this.connection(scope, current, lease);
      const where = and(fenced(lease), eq(observations.leasePrepared, false));
      const [row] = await db
        .select({
          confirmed: observations.observation,
          pending: observations.pendingObservation,
          key: observations.pendingKey,
        })
        .from(observations)
        .where(where)
        .for('update');
      if (!row) throw new TransactionBusyError();
      const deduplicationKey = publicationKey(row, observation);
      const updated = await db
        .update(observations)
        .set({
          pendingObservation: deduplicationKey === null ? null : observation,
          pendingKey: deduplicationKey,
          leasePrepared: true,
          updatedAt: clock,
        })
        .where(where)
        .returning({ id: observations.id });
      requireOne(updated);
      return deduplicationKey === null
        ? ({ kind: 'unchanged' } as const)
        : ({ kind: 'publish', deduplicationKey } as const);
    });
  }

  async requireCurrent(handle: object): Promise<void> {
    const lease = this.lease(handle);
    await this.current(async (scope, current) => {
      const rows = await this.connection(scope, current, lease)
        .select({ id: observations.id })
        .from(observations)
        .where(
          and(
            fenced(lease),
            eq(observations.leasePrepared, true),
            isNotNull(observations.pendingKey),
          ),
        );
      requireOne(rows);
    });
  }

  async complete(handle: object): Promise<void> {
    const lease = this.lease(handle);
    await this.current(async (scope, current) => {
      const db = this.connection(scope, current, lease);
      const rows = await db
        .update(observations)
        .set({
          ...releaseLease,
          observation: sql`coalesce(${observations.pendingObservation}, ${observations.observation})`,
          pendingObservation: null,
          pendingKey: null,
          retryCount: 0,
          nextAttemptAt: null,
        })
        .where(and(fenced(lease), eq(observations.leasePrepared, true)))
        .returning({ id: observations.id });
      requireOne(rows);
      const { tenantId, channel, eventId } = lease;
      await db.insert(receipts).values({ id: randomUUID(), tenantId, channel, eventId, producer });
    });
    this.leases.delete(handle);
  }

  async defer(handle: object): Promise<void> {
    const lease = this.lease(handle);
    await this.current(async (scope, current) => {
      const rows = await this.connection(scope, current, lease)
        .update(observations)
        .set({
          ...releaseLease,
          updatedAt: sql`statement_timestamp()`,
          nextAttemptAt: sql`statement_timestamp() + interval '250 milliseconds' * power(2, least(${observations.retryCount}, 5))`,
          retryCount: sql`least(${observations.retryCount} + 1, 6)`,
        })
        .where(
          and(
            fenced(lease),
            eq(observations.leasePrepared, true),
            isNotNull(observations.pendingKey),
          ),
        )
        .returning({ id: observations.id });
      requireOne(rows);
    });
    this.leases.delete(handle);
  }

  private async claimLease(db: TenantConnection, key: Channel, eventId: string) {
    const token = randomUUID();
    const updated = await db
      .update(observations)
      .set({
        leaseToken: token,
        leaseEventId: eventId,
        leaseExpiresAt: sql`${clock} + interval '30 seconds'`,
        leasePrepared: false,
        nextAttemptAt: null,
        updatedAt: clock,
      })
      .where(
        and(
          byChannel(key),
          or(isNull(observations.leaseExpiresAt), lte(observations.leaseExpiresAt, clock)),
          or(isNull(observations.nextAttemptAt), lte(observations.nextAttemptAt, clock)),
        ),
      )
      .returning({ id: observations.id });
    return updated.length === 1
      ? ({ kind: 'claimed', token } as const)
      : ({ kind: 'busy' } as const);
  }

  private lease(handle: object): Lease {
    const lease = this.leases.get(handle);
    if (!lease) throw new TransactionBusyError();
    return lease;
  }

  private connection(scope: TransactionScope, current: CurrentDelivery, key: Channel) {
    const { tenantId } = scope;
    if (
      tenantId !== key.tenantId ||
      current.tenantId !== tenantId ||
      current.channel !== key.channel
    )
      throw new DatabaseUnavailableError();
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

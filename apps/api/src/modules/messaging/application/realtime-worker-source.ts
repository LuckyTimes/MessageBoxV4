import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  RealtimeAccessDeniedError,
  RealtimeBrokerUnavailableError,
  RealtimeControlCapacityError,
  RealtimeControlProofs,
  type RealtimeCabinetSession,
  type RealtimeControlGrant,
  type RealtimeSubscription,
} from '../domain/realtime.js';

export type RealtimeSubscriptionDelivery = Readonly<{
  tenantId: string;
  channel: string;
  accessRevision: string;
  initialObservation: string;
}>;

export function deliveryFor(
  { tenantId }: TransactionScope,
  { channel, accessRevision, initialObservation }: Omit<RealtimeSubscriptionDelivery, 'tenantId'>,
): RealtimeSubscriptionDelivery {
  return { tenantId, channel, accessRevision, initialObservation };
}

export type RealtimeJournalPage = Readonly<{
  eventIds: readonly string[];
  afterEventId: string | null;
}>;

export abstract class MessagingRealtimeJournal {
  /** Worker-owned traversal of committed rows. Restart each sweep at null. */
  abstract page(scope: TransactionScope, afterEventId: string | null): Promise<RealtimeJournalPage>;
}

export type CurrentWork<T> = (
  scope: TransactionScope,
  delivery: RealtimeSubscriptionDelivery,
) => Promise<T>;

export type RealtimeWorkerGrant = Readonly<{
  handle: object;
  expiresAt: number;
  confirmCurrent(): Promise<void>;
  /** Short local storage work under the owning transaction. Scope expires when work returns. */
  withCurrent<T>(work: CurrentWork<T>): Promise<T>;
  observe(): Promise<string>;
  /** Recheck immediately before publication and after broker I/O. */
  checkpoint(): Promise<void>;
}>;

export interface RealtimeWorkerConsumer {
  /** Register local work synchronously. Obtain authority separately for each sweep. */
  onGrant(grant: RealtimeWorkerGrant): void;
  onRetire(handle: object): void;
}

export abstract class MessagingRealtimeWorkerSource {
  /** One process-local consumer registers during application initialization. */
  abstract register(consumer: RealtimeWorkerConsumer): void;
}

export type GrantLifecycle = Readonly<{ admit(): void; retire(): void }>;

export interface RealtimeWorkerLifecycle {
  readonly connected: boolean;
  lifecycle(
    session: RealtimeCabinetSession,
    grant: RealtimeControlGrant,
    requireLive: () => void,
    retire: () => void,
  ): GrantLifecycle | undefined;
}

type ControlProof = Readonly<{
  grant: RealtimeControlGrant;
  sessionId: string;
  binding: Buffer;
  tabBinding: Buffer | undefined;
  timer: NodeJS.Timeout;
  onRetire: () => void;
}>;

const maxProofTimerDelay = 2_147_483_647;

type ControlProofLimits = Readonly<{ perSession: number; total: number; ttlMs?: number }>;

function tabBinding(tabProof: string | undefined): Buffer | undefined {
  if (tabProof === undefined) return undefined;
  if (!/^[A-Za-z0-9_-]{43}$/u.test(tabProof)) throw new RealtimeAccessDeniedError();
  return createHash('sha256').update(tabProof).digest();
}

export class ProcessRealtimeControlProofs extends RealtimeControlProofs {
  private readonly entries = new Map<string, ControlProof>();
  private readonly limits: ControlProofLimits;
  private readonly ttlMs: number;

  private stopped = false;

  constructor(
    { perSession, total, ttlMs }: ControlProofLimits,
    private readonly worker?: RealtimeWorkerLifecycle,
  ) {
    super();
    if (
      !Number.isSafeInteger(perSession) ||
      !Number.isSafeInteger(total) ||
      perSession <= 0 ||
      total < perSession ||
      (ttlMs !== undefined && (!Number.isSafeInteger(ttlMs) || ttlMs <= 0))
    ) {
      throw new RangeError('Invalid realtime control proof limits.');
    }
    this.limits = { perSession, total };
    this.ttlMs = ttlMs ?? Infinity;
  }

  issue(
    session: RealtimeCabinetSession,
    subscription: RealtimeSubscription,
    onRetire: () => void,
    tabProof?: string,
  ): RealtimeControlGrant {
    if (this.stopped) throw new RealtimeAccessDeniedError();
    const tab = tabBinding(tabProof);
    const { sessionId } = session;
    const binding = Buffer.from(session.binding, 'hex');
    const now = Date.now();
    const expiresAt = Math.min(session.expiresAt, now + this.ttlMs);
    const remaining = expiresAt - now;
    if (!Number.isFinite(session.expiresAt) || remaining <= 0)
      throw new RealtimeAccessDeniedError();
    const previous = this.requireCapacity(
      sessionId,
      now,
      this.worker?.connected && tab ? { binding, tab } : undefined,
    );
    const subscriptionProof = randomBytes(32).toString('base64url');
    if (this.entries.has(subscriptionProof)) throw new RealtimeAccessDeniedError();
    const grant = Object.freeze({ ...subscription, subscriptionProof, expiresAt });
    const lifecycle = this.worker?.lifecycle(
      session,
      grant,
      this.requireLive.bind(this, subscriptionProof, grant),
      this.retire.bind(this, subscriptionProof),
    );
    this.entries.set(subscriptionProof, {
      grant,
      sessionId,
      binding,
      tabBinding: tab,
      timer: this.expiryTimer(subscriptionProof, remaining),
      onRetire: () => {
        try {
          onRetire();
        } finally {
          lifecycle?.retire();
        }
      },
    });
    this.finishAdmission(subscriptionProof, lifecycle, previous);
    return grant;
  }

  require(token: string, session: RealtimeCabinetSession, tabProof?: string): RealtimeControlGrant {
    const entry = this.entries.get(token);
    if (!entry) throw new RealtimeAccessDeniedError();
    const binding = Buffer.from(session.binding, 'hex');
    const tab = tabBinding(tabProof);
    if (
      session.sessionId !== entry.sessionId ||
      binding.length !== entry.binding.length ||
      !timingSafeEqual(entry.binding, binding) ||
      (entry.tabBinding === undefined
        ? tab !== undefined
        : !tab || !timingSafeEqual(entry.tabBinding, tab))
    )
      throw new RealtimeAccessDeniedError();
    this.requireLive(token, entry.grant);
    return entry.grant;
  }

  retire(token: string): void {
    const entry = this.entries.get(token);
    if (!entry) return;
    this.entries.delete(token);
    clearTimeout(entry.timer);
    entry.onRetire();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    for (const token of this.entries.keys()) this.retire(token);
  }

  private finishAdmission(
    token: string,
    lifecycle: GrantLifecycle | undefined,
    previous: string | undefined,
  ): void {
    try {
      lifecycle?.admit();
    } catch {
      this.retire(token);
      throw new RealtimeBrokerUnavailableError();
    }
    if (previous !== undefined) this.retire(previous);
  }

  private requireLive(token: string, grant: RealtimeControlGrant): void {
    if (this.entries.get(token)?.grant !== grant) throw new RealtimeAccessDeniedError();
    if (grant.expiresAt > Date.now()) return;
    this.retire(token);
    throw new RealtimeAccessDeniedError();
  }

  private requireCapacity(
    sessionId: string,
    now: number,
    replacement?: Readonly<{ binding: Buffer; tab: Buffer }>,
  ): string | undefined {
    let previous: string | undefined;
    let sessionCount = 0;
    for (const [token, entry] of this.entries) {
      if (entry.grant.expiresAt <= now) {
        this.retire(token);
        continue;
      }
      if (entry.sessionId !== sessionId) continue;
      if (
        replacement &&
        entry.binding.equals(replacement.binding) &&
        entry.tabBinding?.equals(replacement.tab)
      )
        previous = token;
      sessionCount += 1;
    }
    const replacing = Number(previous !== undefined);
    if (
      this.entries.size - replacing >= this.limits.total ||
      sessionCount - replacing >= this.limits.perSession
    )
      throw new RealtimeControlCapacityError();
    return previous;
  }

  private expiryTimer(token: string, delay: number): NodeJS.Timeout {
    return setTimeout(
      () => {
        const entry = this.entries.get(token);
        if (!entry) return;
        const remaining = entry.grant.expiresAt - Date.now();
        if (remaining <= 0) this.retire(token);
        else this.entries.set(token, { ...entry, timer: this.expiryTimer(token, remaining) });
      },
      Math.min(delay, maxProofTimerDelay),
    ).unref();
  }
}

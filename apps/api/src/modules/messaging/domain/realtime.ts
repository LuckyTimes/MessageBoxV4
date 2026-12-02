import { createHmac } from 'node:crypto';
import { DomainError } from '#shared/domain/domain-error';

export type RealtimeHint = Readonly<{
  refresh: true;
  access_revision: string;
}>;

export type RealtimeSubscription = Readonly<{
  subscription: object;
  channel: string;
  accessRevision: string;
  recovery: 'resync';
}>;

export type RealtimeCabinetSession = Readonly<{
  proof: object;
  sessionId: string;
  tenantId: string;
  actorId: string;
  binding: string;
  expiresAt: number;
}>;

export type RealtimeControlGrant = RealtimeSubscription &
  Readonly<{ subscriptionProof: string; expiresAt: number }>;

export type RealtimeControlAdmission = Readonly<{
  tabProof: string;
  /** A synchronous grant consumer returns the expiry of the capability it signed. */
  admit?: (session: RealtimeCabinetSession, grant: RealtimeControlGrant) => number;
}>;

export type RealtimeCapabilityRequest = Readonly<{ subscriptionProof: string; tabProof: string }>;

export type RealtimeCapabilityScope = Pick<
  RealtimeControlGrant,
  'channel' | 'accessRevision' | 'expiresAt'
> &
  Pick<RealtimeCabinetSession, 'tenantId' | 'actorId' | 'sessionId' | 'binding'> &
  Readonly<{ tabProof: string }>;

export type RealtimeBrokerCapability = Readonly<{ token: string; expiresAt: number }>;

export abstract class RealtimeCapabilityIssuer {
  /** Local signing under the current authority fence. No broker I/O. */
  abstract issue(scope: RealtimeCapabilityScope): RealtimeBrokerCapability;
}

export abstract class RealtimeControlProofs {
  /** After issuance, the proof owns the subscription release. */
  abstract issue(
    session: RealtimeCabinetSession,
    subscription: RealtimeSubscription,
    onRetire: () => void,
    tabProof?: string,
  ): RealtimeControlGrant;
  abstract require(
    token: string,
    session: RealtimeCabinetSession,
    tabProof?: string,
  ): RealtimeControlGrant;
  abstract retire(token: string): void;
}

export function realtimeObservationFingerprint(
  key: Uint8Array,
  items: readonly Readonly<{ id: string; unread_count: number }>[],
  history: Readonly<{ items: readonly unknown[]; has_more: boolean }> | null,
): string {
  // Preview, sort and unassigned count do not use the history cutoff.
  const unread = items
    .map(({ id, unread_count: count }) => [id, count] as const)
    .sort(([left], [right]) => left.localeCompare(right));
  const page = history && { items: history.items, hasMore: history.has_more };
  return createHmac('sha256', key)
    .update(JSON.stringify([unread, page]))
    .digest('base64url');
}

export function realtimeScopeVersion(state: {
  readonly subject_version: number;
  readonly assignment_version: number;
  readonly dialog_generation: number;
}): string {
  return JSON.stringify([state.subject_version, state.assignment_version, state.dialog_generation]);
}

export function isRealtimeDenial(error: unknown): error is DomainError {
  return (
    error instanceof DomainError &&
    (error.kind === 'forbidden' || error.kind === 'unauthorized' || error.kind === 'not_found')
  );
}

export function denyMissingRealtimeScope(error: unknown): never {
  if (isRealtimeDenial(error) && error.kind === 'not_found') throw new RealtimeAccessDeniedError();
  throw error;
}

export type RealtimePublication = Readonly<{
  channel: string;
  deduplicationKey: string;
  hint: RealtimeHint;
}>;

export abstract class RealtimeBroker {
  /** The channel and deduplication key are routing metadata. Send only hint as data. */
  abstract publish(publication: RealtimePublication): Promise<void>;
}

export type RealtimeDelivery = Readonly<{
  tenantId: string;
  channel: string;
  eventId: string;
}>;

export type RealtimeLease = object;
export type RealtimeClaim =
  Readonly<{ kind: 'claimed'; lease: RealtimeLease }> | Readonly<{ kind: 'handled' | 'busy' }>;

export type PreparedRealtimeHint =
  Readonly<{ kind: 'unchanged' }> | Readonly<{ kind: 'publish'; deduplicationKey: string }>;

/**
 * One fenced lease per tenant/channel. Claim skips committed event receipts.
 * Prepare persists a key for the current observation before broker I/O. Keep
 * that key across retries while the observation is the same and issue a fresh
 * one when it changes. An uncertain publication remains pending after deferral
 * or expiry, even if the projection returns to the last confirmed observation.
 * Complete atomically confirms the prepared observation and writes the receipt.
 */
export abstract class RealtimeDeliveryStore {
  abstract claim(delivery: RealtimeDelivery, initialObservation: string): Promise<RealtimeClaim>;
  abstract prepare(lease: RealtimeLease, observation: string): Promise<PreparedRealtimeHint>;
  abstract requireCurrent(lease: RealtimeLease): Promise<void>;
  abstract complete(lease: RealtimeLease): Promise<void>;
  abstract defer(lease: RealtimeLease): Promise<void>;
}

export class RealtimeAccessDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Realtime access is unavailable.');
  }
}

export class RealtimeControlCapacityError extends DomainError {
  readonly code = 'RATE_LIMITED';
  readonly kind = 'rate_limited';
  constructor() {
    super('Too many requests.');
  }
}

export class RealtimeBrokerUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Realtime delivery is unavailable.');
  }
}

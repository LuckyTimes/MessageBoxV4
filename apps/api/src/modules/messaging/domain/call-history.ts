import type { InboundOrigin, NativeInboundEnvelope } from '#modules/connections';

export type CallLifecycleSnapshot = Extract<NativeInboundEnvelope, { kind: 'call' }>['payload'];

type CallHistoryOrigin = Pick<InboundOrigin, 'tenantId' | 'accountId' | 'provider'>;
type CallHistoryIdentity = Readonly<{
  tenantId: string;
  accountId: string;
  providerGeneration: string;
  providerCallId: string;
}>;
type CallHistory = Readonly<{
  identity: CallHistoryIdentity;
  snapshot: CallLifecycleSnapshot;
}>;
type CallHistoryInput = Readonly<{
  origin: CallHistoryOrigin;
  snapshot: CallLifecycleSnapshot;
  previous: CallHistory | null;
  peer: 'known' | 'unknown' | 'purged';
}>;
type CallFact = Readonly<{
  direction: CallLifecycleSnapshot['direction'];
  occurredAt: string;
}>;
type CallPublication = CallFact &
  (
    | Readonly<{ phase: 'start' }>
    | Readonly<{ phase: 'end'; outcome: NonNullable<CallLifecycleSnapshot['outcome']> }>
  );

type CallHistoryDecision =
  | Readonly<{
      kind: 'apply';
      history: CallHistory;
      publications: readonly CallPublication[];
    }>
  | Readonly<{
      kind:
        | 'invalid'
        | 'unsupported-provider'
        | 'unknown-peer'
        | 'suppressed'
        | 'stale'
        | 'duplicate'
        | 'conflict';
    }>;

export function callHistoryIdentity(
  origin: Pick<CallHistoryOrigin, 'tenantId' | 'accountId'>,
  snapshot: Pick<CallLifecycleSnapshot, 'generation' | 'call_id'>,
): CallHistoryIdentity {
  return Object.freeze({
    tenantId: origin.tenantId,
    accountId: origin.accountId,
    providerGeneration: snapshot.generation.toLowerCase(),
    providerCallId: snapshot.call_id.toLowerCase(),
  });
}

function sameIdentity(left: CallHistoryIdentity, right: CallHistoryIdentity): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.providerGeneration === right.providerGeneration &&
    left.providerCallId === right.providerCallId
  );
}

function isTerminal(snapshot: CallLifecycleSnapshot): boolean {
  return snapshot.state === 'ended' || snapshot.state === 'failed';
}

function hasValidFacts(snapshot: CallLifecycleSnapshot): boolean {
  if (
    !Number.isInteger(snapshot.revision) ||
    snapshot.revision < 1 ||
    snapshot.revision > 2147483647
  )
    return false;
  if (snapshot.duration_ms !== null && snapshot.active_at === null) return false;
  if (isTerminal(snapshot)) return snapshot.ended_at !== null && snapshot.outcome !== null;
  return snapshot.ended_at === null && snapshot.outcome === null && snapshot.duration_ms === null;
}

function hasHonestOutcome(snapshot: CallLifecycleSnapshot): boolean {
  return (
    snapshot.outcome !== 'completed' ||
    (snapshot.active_at !== null && snapshot.evidence === 'confirmed_active')
  );
}

function sameOriginFacts(left: CallLifecycleSnapshot, right: CallLifecycleSnapshot): boolean {
  return (
    left.external_conversation_id === right.external_conversation_id &&
    left.direction === right.direction &&
    left.created_at === right.created_at
  );
}

function sameFacts(left: CallLifecycleSnapshot, right: CallLifecycleSnapshot): boolean {
  return (
    sameOriginFacts(left, right) &&
    left.state === right.state &&
    left.started_at === right.started_at &&
    left.active_at === right.active_at &&
    left.ended_at === right.ended_at &&
    left.duration_ms === right.duration_ms &&
    left.outcome === right.outcome &&
    left.evidence === right.evidence
  );
}

function preservesObservedFacts(
  previous: CallLifecycleSnapshot,
  incoming: CallLifecycleSnapshot,
): boolean {
  if (!sameOriginFacts(previous, incoming)) return false;
  if (previous.started_at !== null) {
    if (previous.started_at !== incoming.started_at || incoming.outcome === 'preparation_only')
      return false;
  }
  return previous.active_at === null || previous.active_at === incoming.active_at;
}

function compareRevision(
  previous: CallLifecycleSnapshot,
  incoming: CallLifecycleSnapshot,
): 'stale' | 'duplicate' | 'conflict' | 'advance' {
  if (incoming.revision < previous.revision) return 'stale';
  if (incoming.revision === previous.revision)
    return sameFacts(previous, incoming) ? 'duplicate' : 'conflict';
  if (isTerminal(previous)) return sameFacts(previous, incoming) ? 'advance' : 'conflict';
  return preservesObservedFacts(previous, incoming) ? 'advance' : 'conflict';
}

function observedEnd(snapshot: CallLifecycleSnapshot): CallPublication | null {
  const {
    direction,
    started_at: startedAt,
    active_at: activeAt,
    ended_at: endedAt,
    outcome,
  } = snapshot;
  if (endedAt === null || outcome === null) return null;
  if (outcome === 'interrupted' && startedAt === null && activeAt === null) return null;
  return Object.freeze({ phase: 'end', direction, occurredAt: endedAt, outcome });
}

function newlyObservedPublications(
  previous: CallLifecycleSnapshot | null,
  incoming: CallLifecycleSnapshot,
): readonly CallPublication[] {
  if ((previous && isTerminal(previous)) || incoming.outcome === 'preparation_only') return [];
  const { direction, started_at: startedAt } = incoming;
  const publications: CallPublication[] = [];
  if ((previous?.started_at ?? null) === null && startedAt !== null)
    publications.push(Object.freeze({ phase: 'start', direction, occurredAt: startedAt }));
  const end = observedEnd(incoming);
  if (end !== null) publications.push(end);
  return publications;
}

function rejectedCallInput({ origin, snapshot, peer }: CallHistoryInput) {
  if (origin.provider !== 'telegram') return 'unsupported-provider';
  if (peer === 'purged') return 'suppressed';
  if (!hasValidFacts(snapshot)) return 'invalid';
  return peer === 'unknown' ? 'unknown-peer' : null;
}

/** Plans over a validated Connections snapshot and the owner's existing peer/purge decision. */
export function planCallHistory(input: CallHistoryInput): CallHistoryDecision {
  const { origin, snapshot, previous } = input;
  const admission = rejectedCallInput(input);
  if (admission !== null) return { kind: admission };

  const identity = callHistoryIdentity(origin, snapshot);
  if (previous !== null) {
    if (!sameIdentity(previous.identity, identity)) return { kind: 'conflict' };
    const revision = compareRevision(previous.snapshot, snapshot);
    if (revision !== 'advance') return { kind: revision };
  }

  if (!hasHonestOutcome(snapshot)) return { kind: 'invalid' };

  return {
    kind: 'apply',
    history: Object.freeze({ identity, snapshot: Object.freeze({ ...snapshot }) }),
    publications: Object.freeze(newlyObservedPublications(previous?.snapshot ?? null, snapshot)),
  };
}

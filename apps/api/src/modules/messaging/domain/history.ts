import { DomainError } from '#shared/domain/domain-error';

export type HistoryEntryKind = 'message' | 'session_started' | 'session_ended';

/** UTC timestamps use six fractional digits; native Date would discard microseconds. */
export type HistoryOrderKey = readonly [
  occurredAt: string,
  sessionTime: string,
  sessionKey: string,
  phase: '0' | '1' | '2',
  id: string,
];

export interface HistoryOrderingFacts {
  readonly id: string;
  readonly kind: HistoryEntryKind;
  readonly occurredAt: string;
  readonly session: { readonly id: string; readonly startedAt: string } | null;
}

export class InvalidHistoryOrderError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';

  constructor() {
    super('Invalid history ordering facts');
  }
}

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$/u;

function requireTimestamp(value: string): void {
  if (!timestampPattern.test(value)) throw new InvalidHistoryOrderError();
  // Validate the calendar at millisecond precision without using it for ordering.
  const millisecond = value.slice(0, 23) + 'Z';
  const parsed = new Date(millisecond);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== millisecond) {
    throw new InvalidHistoryOrderError();
  }
}

function validateOrderingFacts(facts: HistoryOrderingFacts): void {
  requireTimestamp(facts.occurredAt);
  if (!uuidPattern.test(facts.id)) throw new InvalidHistoryOrderError();
  if (facts.session !== null) {
    requireTimestamp(facts.session.startedAt);
    if (!uuidPattern.test(facts.session.id)) throw new InvalidHistoryOrderError();
  }
  if (facts.kind !== 'message' && facts.session?.id !== facts.id) {
    throw new InvalidHistoryOrderError();
  }
}

/** Facts must already be authorized in the owning snapshot; this grants no access. */
export function historyOrderKey(facts: HistoryOrderingFacts): HistoryOrderKey {
  validateOrderingFacts(facts);
  const phase = facts.kind === 'session_started' ? '0' : facts.kind === 'session_ended' ? '2' : '1';
  const suffix =
    facts.kind === 'session_started' ? ':start' : facts.kind === 'session_ended' ? ':end' : '';
  return [
    facts.occurredAt,
    facts.session?.startedAt ?? facts.occurredAt,
    facts.session?.id ?? '',
    phase,
    facts.id + suffix,
  ];
}

export function compareHistoryOrderKeys(a: HistoryOrderKey, b: HistoryOrderKey): number {
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (left !== undefined && right !== undefined && left !== right) return left < right ? -1 : 1;
  }
  return 0;
}

export interface OrderedHistoryEntry {
  readonly kind: HistoryEntryKind | 'call';
  readonly orderKey: HistoryOrderKey;
}
export interface HistoryContinuation {
  readonly message: HistoryOrderKey | null;
  readonly event: HistoryOrderKey | null;
  readonly floor: HistoryOrderKey | null;
}
export interface HistoryPageSelection {
  readonly continuation: HistoryContinuation | null;
  readonly direction: 'older' | 'newer' | null;
}
export interface SelectedHistoryPage<T extends OrderedHistoryEntry> {
  readonly items: readonly T[];
  readonly older: HistoryContinuation | null;
  readonly newer: HistoryContinuation | null;
  readonly hasMore: boolean;
}
interface StreamSelection {
  readonly boundary: HistoryOrderKey | null;
  readonly floor: HistoryOrderKey | null;
  readonly newer: boolean;
}
function selectHistoryStream<T extends OrderedHistoryEntry>(
  stream: readonly T[],
  selection: StreamSelection,
): readonly T[] {
  return stream
    .filter(({ orderKey }) => {
      if (selection.floor !== null && compareHistoryOrderKeys(orderKey, selection.floor) < 0)
        return false;
      if (selection.boundary === null) return true;
      const comparison = compareHistoryOrderKeys(orderKey, selection.boundary);
      return selection.newer ? comparison > 0 : comparison < 0;
    })
    .sort((a, b) => (selection.newer ? 1 : -1) * compareHistoryOrderKeys(a.orderKey, b.orderKey))
    .slice(0, 51);
}
function pageBoundary(
  items: readonly OrderedHistoryEntry[],
  end: 'oldest' | 'newest',
  fallback: HistoryOrderKey | null,
): HistoryOrderKey | null {
  return (end === 'oldest' ? items[0] : items[items.length - 1])?.orderKey ?? fallback;
}

function previousWindow(
  state: HistoryContinuation,
  messages: readonly OrderedHistoryEntry[],
  events: readonly OrderedHistoryEntry[],
): HistoryContinuation | null {
  if (!state.message && !state.event) return null;
  // A forward page can exhaust either stream. On reversal its last seen
  // row must be included, so restart that stream without an exclusive key.
  const message = messages[0]?.orderKey ?? null;
  return { message, event: events[0]?.orderKey ?? null, floor: message ?? state.message };
}

function eventPrecedesFloor(event: HistoryOrderKey | null, floor: HistoryOrderKey | null): boolean {
  return event !== null && floor !== null && compareHistoryOrderKeys(event, floor) < 0;
}

function newerContinuation(
  { state, newer, initial }: NormalizedHistorySelection,
  messages: readonly OrderedHistoryEntry[],
  events: readonly OrderedHistoryEntry[],
  floor: HistoryOrderKey | null,
): HistoryContinuation | null {
  if (initial && messages.length === 0 && events.length === 0) return null;
  const message = pageBoundary(messages, 'newest', newer ? state.message : null);
  // A message-only page can follow much older service facts on reversal.
  // Resume at the previous event inclusively so its first row survives the turn.
  if (!newer && events.length === 0 && eventPrecedesFloor(state.event, floor))
    return { message, event: null, floor: state.event };
  return {
    message,
    event: pageBoundary(events, 'newest', (newer ? state.event : null) ?? floor),
    floor,
  };
}

/**
 * Source-compatible two-stream window over an already authorized immutable snapshot.
 * Service facts do not consume the fifty-message quota. No read receipts or ACL decisions.
 */
export function selectHistoryPage<T extends OrderedHistoryEntry>(
  entries: readonly T[],
  selection: HistoryPageSelection,
): SelectedHistoryPage<T> {
  const normalized = normalizeSelection(selection);
  const { state, newer } = normalized;
  const streams = historyPageStreams(entries, normalized);
  const mMore = streams.messages.length > 50;
  const eMore = streams.events.length > 50;
  const messagesPage = streams.messages.slice(0, 50);
  const eventsPage = streams.events.slice(0, 50);
  if (!newer) {
    messagesPage.reverse();
    eventsPage.reverse();
  }
  const oldM = pageBoundary(messagesPage, 'oldest', state.message);
  const oldE = pageBoundary(eventsPage, 'oldest', state.event ?? streams.floor);
  const olderMore = mMore || hasOlderHistoryEvents(entries, oldE);
  const items = [...messagesPage, ...eventsPage].sort((a, b) =>
    compareHistoryOrderKeys(a.orderKey, b.orderKey),
  );
  return {
    items,
    older: newer
      ? previousWindow(state, messagesPage, eventsPage)
      : olderMore
        ? { message: oldM, event: oldE, floor: streams.floor }
        : null,
    newer: newerContinuation(normalized, messagesPage, eventsPage, streams.floor),
    hasMore: newer ? mMore || eMore : olderMore,
  };
}

function hasOlderHistoryEvents(
  entries: readonly OrderedHistoryEntry[],
  boundary: HistoryOrderKey | null,
): boolean {
  return (
    boundary !== null &&
    entries.some(
      (entry) => entry.kind !== 'message' && compareHistoryOrderKeys(entry.orderKey, boundary) < 0,
    )
  );
}

interface NormalizedHistorySelection {
  readonly state: HistoryContinuation;
  readonly direction: 'older' | 'newer' | null;
  readonly newer: boolean;
  readonly initial: boolean;
}
function normalizeSelection(selection: HistoryPageSelection): NormalizedHistorySelection {
  const { continuation, direction } = selection;
  if ((continuation === null) !== (direction === null)) throw new InvalidHistoryOrderError();
  return {
    state: continuation ?? { message: null, event: null, floor: null },
    direction,
    newer: direction === 'newer',
    initial: continuation === null,
  };
}
export function shouldReadHistoryMessages(
  direction: HistoryPageSelection['direction'],
  state: HistoryContinuation,
): boolean {
  // A null message key with a floor restarts the known message stream. A
  // service-only history has neither and must not absorb new messages going back.
  return direction !== 'older' || state.message !== null || state.floor !== null;
}

function messageHistoryStream<T extends OrderedHistoryEntry>(
  entries: readonly T[],
  selection: NormalizedHistorySelection,
): readonly T[] {
  const { state, direction, newer } = selection;
  if (!shouldReadHistoryMessages(direction, state)) return [];
  return selectHistoryStream(
    entries.filter((entry) => entry.kind === 'message'),
    {
      boundary: state.message,
      floor: null,
      newer,
    },
  );
}
export function historyEventWindow(
  messages: readonly OrderedHistoryEntry[],
  direction: HistoryPageSelection['direction'],
  state: HistoryContinuation,
): Readonly<{ floor: HistoryOrderKey | null; eventFloor: HistoryOrderKey | null }> {
  // On reversal the last event can precede every message. The event cursor
  // already excludes earlier rows, so the old message floor must not hide a gap.
  if (direction === 'newer') {
    const { event, floor } = state;
    if (eventPrecedesFloor(event, floor)) return { floor: null, eventFloor: null };
    return { floor, eventFloor: floor };
  }
  const oldest = messages[Math.min(messages.length, 50) - 1];
  const floor = oldest?.orderKey ?? state.floor;
  const eventFloor = direction === 'older' && messages.length <= 50 ? null : floor;
  return { floor, eventFloor };
}

function historyPageStreams<T extends OrderedHistoryEntry>(
  entries: readonly T[],
  selection: NormalizedHistorySelection,
): {
  readonly messages: readonly T[];
  readonly events: readonly T[];
  readonly floor: HistoryOrderKey | null;
} {
  const { state, direction, newer } = selection;
  const messagesPage = messageHistoryStream(entries, selection);
  const { floor, eventFloor } = historyEventWindow(messagesPage, direction, state);
  const eventsPage = selectHistoryStream(
    entries.filter((entry) => entry.kind !== 'message'),
    { boundary: state.event, floor: eventFloor, newer },
  );
  return { messages: messagesPage, events: eventsPage, floor };
}

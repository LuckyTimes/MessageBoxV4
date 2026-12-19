import { describe, expect, it } from 'vitest';
import {
  compareHistoryOrderKeys,
  selectHistoryPage,
  historyOrderKey,
  InvalidHistoryOrderError,
} from './history.js';

const first = '00000000-0000-4000-8000-000000000001';
const second = '00000000-0000-4000-8000-000000000002';
const stamp = '2026-11-09T12:00:00.000001+00:00';

describe('history total order', () => {
  it('retains microseconds that native Date would merge', () => {
    const earlier = historyOrderKey({
      id: second,
      kind: 'message',
      occurredAt: stamp,
      session: null,
    });
    const later = historyOrderKey({
      id: first,
      kind: 'message',
      occurredAt: '2026-11-09T12:00:00.000002+00:00',
      session: null,
    });

    expect(compareHistoryOrderKeys(earlier, later)).toBe(-1);
    expect(compareHistoryOrderKeys(later, earlier)).toBe(1);
  });

  it('places start before message before end at the same instant and session', () => {
    const session = { id: first, startedAt: stamp };
    const start = historyOrderKey({
      id: first,
      kind: 'session_started',
      occurredAt: stamp,
      session,
    });
    const message = historyOrderKey({ id: second, kind: 'message', occurredAt: stamp, session });
    const end = historyOrderKey({ id: first, kind: 'session_ended', occurredAt: stamp, session });

    expect(start).toEqual([stamp, stamp, first, '0', first + ':start']);
    expect(end).toEqual([stamp, stamp, first, '2', first + ':end']);
    expect(compareHistoryOrderKeys(start, message)).toBe(-1);
    expect(compareHistoryOrderKeys(message, end)).toBe(-1);
  });

  it('orders tied messages by their linked session start before message id', () => {
    const earlierSession = historyOrderKey({
      id: second,
      kind: 'message',
      occurredAt: stamp,
      session: { id: second, startedAt: '2026-11-08T12:00:00.000001+00:00' },
    });
    const laterSession = historyOrderKey({
      id: first,
      kind: 'message',
      occurredAt: stamp,
      session: { id: first, startedAt: stamp },
    });

    expect(compareHistoryOrderKeys(earlierSession, laterSession)).toBe(-1);
  });

  it('uses stable id as the final tie break for sessionless messages', () => {
    const a = historyOrderKey({ id: first, kind: 'message', occurredAt: stamp, session: null });
    const b = historyOrderKey({ id: second, kind: 'message', occurredAt: stamp, session: null });

    expect(a).toEqual([stamp, stamp, '', '1', first]);
    expect(compareHistoryOrderKeys(a, b)).toBe(-1);
    expect(compareHistoryOrderKeys(a, a)).toBe(0);
  });

  it('rejects an impossible calendar date without normalizing away precision', () => {
    expect(() =>
      historyOrderKey({
        id: first,
        kind: 'message',
        occurredAt: '2026-02-30T12:00:00.123456+00:00',
        session: null,
      }),
    ).toThrow(InvalidHistoryOrderError);
  });

  it('rejects noncanonical timezone and fractional precision', () => {
    expect(() =>
      historyOrderKey({
        id: first,
        kind: 'message',
        occurredAt: '2026-11-09T12:00:00.001Z',
        session: null,
      }),
    ).toThrow(InvalidHistoryOrderError);
  });

  it('rejects a session event whose identity disagrees with the session', () => {
    expect(() =>
      historyOrderKey({
        id: first,
        kind: 'session_ended',
        occurredAt: stamp,
        session: { id: second, startedAt: stamp },
      }),
    ).toThrow(InvalidHistoryOrderError);
  });

  it('rejects a session event with no actual session', () => {
    expect(() =>
      historyOrderKey({
        id: first,
        kind: 'session_started',
        occurredAt: stamp,
        session: null,
      }),
    ).toThrow(InvalidHistoryOrderError);
  });
});

function orderedEntry(index: number, kind: 'message' | 'session_started' = 'message') {
  const id = '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0');
  const occurredAt = '2026-11-09T12:00:00.' + String(index).padStart(6, '0') + '+00:00';
  return {
    kind,
    orderKey: historyOrderKey({
      id,
      kind,
      occurredAt,
      session: kind === 'message' ? null : { id, startedAt: occurredAt },
    }),
  };
}
function stream(count: number, start = 0, kind: 'message' | 'session_started' = 'message') {
  return Array.from({ length: count }, (_, index) => orderedEntry(start + index, kind));
}
describe('history independent message and event windows', () => {
  it('keeps fifty messages independently of fifty service facts', () => {
    const page = selectHistoryPage([...stream(60, 100), ...stream(60, 110, 'session_started')], {
      continuation: null,
      direction: null,
    });
    expect(page.items.filter((entry) => entry.kind === 'message')).toEqual(stream(50, 110));
    expect(page.items.filter((entry) => entry.kind !== 'message')).toEqual(
      stream(50, 120, 'session_started'),
    );
    expect(page.hasMore).toBe(true);
  });

  it('continues event-only history after messages are exhausted', () => {
    const entries = stream(120, 0, 'session_started');
    const firstPage = selectHistoryPage(entries, { continuation: null, direction: null });
    const secondPage = selectHistoryPage(entries, {
      continuation: firstPage.older,
      direction: 'older',
    });
    const thirdPage = selectHistoryPage(entries, {
      continuation: secondPage.older,
      direction: 'older',
    });
    expect(firstPage.items).toEqual(stream(50, 70, 'session_started'));
    expect(secondPage.items).toEqual(stream(50, 20, 'session_started'));
    expect(thirdPage.items).toEqual(stream(20, 0, 'session_started'));
    expect(thirdPage.older).toBeNull();
  });

  it('keeps events below the initial message window for explicit older requests', () => {
    const entries = [...stream(2, 100), ...stream(2, 1, 'session_started')];
    const initial = selectHistoryPage(entries, { continuation: null, direction: null });
    const older = selectHistoryPage(entries, { continuation: initial.older, direction: 'older' });
    expect(initial.items).toEqual(stream(2, 100));
    expect(initial.older?.event).toEqual(orderedEntry(100).orderKey);
    expect(older.items).toEqual(stream(2, 1, 'session_started'));
    expect(older.older).toBeNull();
  });

  it('returns all newer service events when reversing below the first message', () => {
    const events = stream(60, 1, 'session_started');
    const messages = stream(1, 100);
    const entries = [...events, ...messages];
    const head = selectHistoryPage(entries, { continuation: null, direction: null });
    const middle = selectHistoryPage(entries, { continuation: head.older, direction: 'older' });
    const bottom = selectHistoryPage(entries, { continuation: middle.older, direction: 'older' });

    const back = selectHistoryPage(entries, { continuation: bottom.newer, direction: 'newer' });

    expect([...bottom.items, ...back.items]).toEqual(entries);
  });

  it('includes the first newer event when an older page contains only messages', () => {
    const event = orderedEntry(51, 'session_started');
    const entries = [...stream(51), event];
    const head = selectHistoryPage(entries, { continuation: null, direction: null });
    const tail = selectHistoryPage(entries, { continuation: head.older, direction: 'older' });

    const back = selectHistoryPage(entries, { continuation: tail.newer, direction: 'newer' });

    expect([...tail.items, ...back.items]).toEqual(entries);
  });

  it('offers the earlier messages after navigating forward to the latest message page', () => {
    const entries = stream(51);
    const head = selectHistoryPage(entries, { continuation: null, direction: null });
    const tail = selectHistoryPage(entries, { continuation: head.older, direction: 'older' });
    const back = selectHistoryPage(entries, { continuation: tail.newer, direction: 'newer' });

    expect(back.hasMore).toBe(false);
    expect(back.older).not.toBeNull();
    expect(
      selectHistoryPage(entries, { continuation: back.older, direction: 'older' }).items,
    ).toEqual(tail.items);
  });

  it('restores a message when going back from a newer event-only page', () => {
    const entries = [...stream(1), ...stream(101, 1, 'session_started')];
    const head = selectHistoryPage(entries, { continuation: null, direction: null });
    const middle = selectHistoryPage(entries, { continuation: head.older, direction: 'older' });
    const tail = selectHistoryPage(entries, { continuation: middle.older, direction: 'older' });
    const next = selectHistoryPage(entries, { continuation: tail.newer, direction: 'newer' });
    const top = selectHistoryPage(entries, { continuation: next.newer, direction: 'newer' });

    const back = selectHistoryPage(entries, { continuation: top.older, direction: 'older' });

    expect(back.items).toEqual(next.items);
  });

  it('restores early service facts when turning twice between disjoint streams', () => {
    const events = stream(151, 0, 'session_started');
    const entries = [...events, ...stream(51, 151)];
    const page = selectHistoryPage(entries, {
      direction: 'newer',
      continuation: {
        message: orderedEntry(201).orderKey,
        event: orderedEntry(100, 'session_started').orderKey,
        floor: null,
      },
    });
    expect(page.items).toEqual(events.slice(-50));

    const back = selectHistoryPage(entries, { continuation: page.older, direction: 'older' });
    const forward = selectHistoryPage(entries, { continuation: back.newer, direction: 'newer' });

    expect(back.items).toEqual(stream(50, 152));
    expect(forward.items).toEqual(page.items);
  });

  it('fetches only new messages and retains a concrete empty-event boundary', () => {
    const initial = selectHistoryPage(stream(50), { continuation: null, direction: null });
    const refresh = selectHistoryPage([...stream(53), orderedEntry(25, 'session_started')], {
      continuation: initial.newer,
      direction: 'newer',
    });
    expect(refresh.items.filter((entry) => entry.kind === 'message')).toEqual(stream(3, 50));
    expect(refresh.items.filter((entry) => entry.kind !== 'message')).toEqual([
      orderedEntry(25, 'session_started'),
    ]);
    expect(refresh.hasMore).toBe(false);
  });

  it('has no cursor on an empty initial snapshot', () => {
    expect(selectHistoryPage([], { continuation: null, direction: null })).toEqual({
      items: [],
      older: null,
      newer: null,
      hasMore: false,
    });
  });

  it('retains continuation after an empty background refresh', () => {
    const initial = selectHistoryPage(stream(1), { continuation: null, direction: null });
    const refresh = selectHistoryPage(stream(1), {
      continuation: initial.newer,
      direction: 'newer',
    });
    expect(refresh.items).toEqual([]);
    expect(refresh.newer).toEqual(initial.newer);
  });

  it('rejects a direction without continuation', () => {
    expect(() => selectHistoryPage([], { continuation: null, direction: 'older' })).toThrow(
      InvalidHistoryOrderError,
    );
  });
});

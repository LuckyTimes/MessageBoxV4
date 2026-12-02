import { describe, expect, it } from 'vitest';
import {
  callHistoryIdentity,
  planCallHistory,
  type CallLifecycleSnapshot,
} from './call-history.js';

const origin = { tenantId: 'tenant-a', accountId: 'account-a', provider: 'telegram' } as const;
const createdAt = '2026-11-16T10:00:00.000001Z';
const startedAt = '2026-11-16T10:00:01.000001Z';
const activeAt = '2026-11-16T10:00:02.000001Z';
const endedAt = '2026-11-16T10:00:03.000001Z';
const ringing = {
  call_id: '00000000-0000-4000-8000-000000000003',
  generation: '00000000-0000-4000-8000-000000000004',
  external_conversation_id: '9007199254740993',
  revision: 2,
  direction: 'inbound',
  state: 'ringing',
  created_at: createdAt,
  started_at: startedAt,
  active_at: null,
  ended_at: null,
  duration_ms: null,
  outcome: null,
  evidence: 'none',
} satisfies CallLifecycleSnapshot;
const terminal = {
  ...ringing,
  revision: 4,
  state: 'ended',
  active_at: activeAt,
  ended_at: endedAt,
  duration_ms: 1000,
  outcome: 'completed',
  evidence: 'confirmed_active',
} satisfies CallLifecycleSnapshot;
const known = { origin, peer: 'known', previous: null } as const;

function accept(snapshot: CallLifecycleSnapshot) {
  const result = planCallHistory({ ...known, snapshot });
  if (result.kind !== 'apply') throw new Error('Expected a history update');
  return result.history;
}

describe('Telegram call history', () => {
  it('orders separate observed start and end facts for a terminal-first snapshot', () => {
    const result = planCallHistory({ ...known, snapshot: terminal });

    expect(result).toEqual({
      kind: 'apply',
      history: {
        identity: {
          tenantId: 'tenant-a',
          accountId: 'account-a',
          providerGeneration: terminal.generation,
          providerCallId: terminal.call_id,
        },
        snapshot: terminal,
      },
      publications: [
        { phase: 'start', direction: 'inbound', occurredAt: startedAt },
        { phase: 'end', direction: 'inbound', occurredAt: endedAt, outcome: 'completed' },
      ],
    });
  });

  it('publishes only the new end after an outgoing start without treating local hangup as completed', () => {
    const snapshot = { ...ringing, direction: 'outbound' } as const;
    const start = planCallHistory({ ...known, snapshot });
    const previous = accept(snapshot);
    const ended = {
      ...terminal,
      direction: 'outbound',
      outcome: 'local_ended',
      evidence: 'local_hangup',
    } as const;

    expect(start).toMatchObject({
      kind: 'apply',
      publications: [{ phase: 'start', direction: 'outbound', occurredAt: startedAt }],
    });
    expect(planCallHistory({ ...known, snapshot: ended, previous })).toMatchObject({
      kind: 'apply',
      publications: [
        { phase: 'end', direction: 'outbound', occurredAt: endedAt, outcome: 'local_ended' },
      ],
    });
  });

  it('ignores an older start and deduplicates an exact terminal replay', () => {
    const previous = accept(terminal);

    expect(planCallHistory({ ...known, snapshot: ringing, previous })).toEqual({ kind: 'stale' });
    expect(planCallHistory({ ...known, snapshot: { ...terminal }, previous })).toEqual({
      kind: 'duplicate',
    });
    expect(previous.snapshot).toEqual(terminal);
  });

  it('advances a higher identical terminal revision without repeating publications', () => {
    const previous = accept(terminal);
    const snapshot = { ...terminal, revision: 5 };

    expect(planCallHistory({ ...known, snapshot, previous })).toEqual({
      kind: 'apply',
      history: { identity: previous.identity, snapshot },
      publications: [],
    });
  });

  it.each([
    ['outcome', { outcome: 'unknown' }],
    ['evidence', { evidence: 'ambiguous_end' }],
    ['state', { state: 'failed' }],
    ['duration', { duration_ms: 0 }],
    ['active time', { active_at: endedAt }],
    ['end time', { ended_at: startedAt }],
    ['start time', { started_at: null }],
    ['creation time', { created_at: startedAt }],
    ['peer', { external_conversation_id: '9007199254740994' }],
    ['direction', { direction: 'outbound' }],
  ] satisfies readonly [string, Partial<CallLifecycleSnapshot>][])(
    'rejects conflicts in terminal %s',
    (_field, change) => {
      const previous = accept(terminal);

      expect(planCallHistory({ ...known, snapshot: { ...terminal, ...change }, previous })).toEqual(
        {
          kind: 'conflict',
        },
      );
      expect(
        planCallHistory({ ...known, snapshot: { ...terminal, ...change, revision: 5 }, previous }),
      ).toEqual({ kind: 'conflict' });
      expect(previous.snapshot).toEqual(terminal);
    },
  );

  it('rejects equal-revision conflicts and higher revisions that retract a published start', () => {
    const previous = accept(ringing);

    expect(
      planCallHistory({ ...known, snapshot: { ...ringing, state: 'connecting' }, previous }),
    ).toEqual({ kind: 'conflict' });
    expect(
      planCallHistory({ ...known, snapshot: { ...terminal, started_at: null }, previous }),
    ).toEqual({ kind: 'conflict' });
  });

  it('can publish a later observed start after a bare prepared snapshot', () => {
    const snapshot = { ...ringing, revision: 1, state: 'prepared', started_at: null } as const;

    expect(planCallHistory({ ...known, snapshot })).toMatchObject({
      kind: 'apply',
      publications: [],
    });
    expect(
      planCallHistory({ ...known, snapshot: ringing, previous: accept(snapshot) }),
    ).toMatchObject({
      kind: 'apply',
      publications: [{ phase: 'start', direction: 'inbound', occurredAt: startedAt }],
    });
  });

  it.each([
    ['preparation_only', 'never_started'],
    ['interrupted', 'process_restart'],
  ] as const)('keeps %s audit evidence without publishing a service fact', (outcome, evidence) => {
    const snapshot = {
      ...terminal,
      started_at: null,
      active_at: null,
      duration_ms: null,
      outcome,
      evidence,
    };

    expect(planCallHistory({ ...known, snapshot })).toMatchObject({
      kind: 'apply',
      history: { snapshot },
      publications: [],
    });
  });

  it('preserves a started interruption and preserves the absence of native active and duration', () => {
    const snapshot = {
      ...terminal,
      active_at: null,
      duration_ms: null,
      outcome: 'interrupted',
      evidence: 'process_restart',
    } as const;

    expect(planCallHistory({ ...known, snapshot })).toMatchObject({
      kind: 'apply',
      history: { snapshot },
      publications: [
        { phase: 'start', direction: 'inbound', occurredAt: startedAt },
        { phase: 'end', direction: 'inbound', occurredAt: endedAt, outcome: 'interrupted' },
      ],
    });
  });

  it('publishes only an observed end for a rejection without a start timestamp', () => {
    const snapshot = {
      ...terminal,
      started_at: null,
      active_at: null,
      duration_ms: null,
      outcome: 'rejected',
      evidence: 'local_reject',
    } as const;

    expect(planCallHistory({ ...known, snapshot })).toMatchObject({
      kind: 'apply',
      publications: [
        { phase: 'end', direction: 'inbound', occurredAt: endedAt, outcome: 'rejected' },
      ],
    });
  });

  it('keeps terminal-first phase order when the observed timestamps tie', () => {
    const snapshot = { ...terminal, ended_at: startedAt, active_at: startedAt, duration_ms: 0 };

    expect(planCallHistory({ ...known, snapshot })).toMatchObject({
      kind: 'apply',
      publications: [
        { phase: 'start', direction: 'inbound', occurredAt: startedAt },
        { phase: 'end', direction: 'inbound', occurredAt: startedAt, outcome: 'completed' },
      ],
    });
  });

  it('does not backfill a missing terminal-first start from an older revision', () => {
    const snapshot = {
      ...terminal,
      started_at: null,
      active_at: null,
      duration_ms: null,
      outcome: 'unknown',
      evidence: 'ambiguous_end',
    } as const;
    const previous = accept(snapshot);

    expect(planCallHistory({ ...known, snapshot: ringing, previous })).toEqual({ kind: 'stale' });
    expect(previous.snapshot.started_at).toBeNull();
  });

  it('emits neither a history update nor an effect for an unknown peer or a purged identity', () => {
    expect(planCallHistory({ ...known, snapshot: terminal, peer: 'unknown' })).toEqual({
      kind: 'unknown-peer',
    });
    expect(
      planCallHistory({ ...known, snapshot: { ...terminal, revision: 5 }, peer: 'purged' }),
    ).toEqual({ kind: 'suppressed' });
  });

  it.each(['whatsapp', 'max'] as const)('does not admit %s to Telegram history', (provider) => {
    expect(
      planCallHistory({ ...known, origin: { ...origin, provider }, snapshot: terminal }),
    ).toEqual({
      kind: 'unsupported-provider',
    });
  });

  it('isolates tenant, account, provider generation and call identity', () => {
    const previous = accept(terminal);
    const tenant = { ...origin, tenantId: 'tenant-b' };
    const account = { ...origin, accountId: 'account-b' };
    const generation = { ...terminal, generation: '00000000-0000-4000-8000-000000000005' };
    const call = { ...terminal, call_id: '00000000-0000-4000-8000-000000000006' };

    expect(callHistoryIdentity(tenant, terminal)).not.toEqual(previous.identity);
    expect(callHistoryIdentity(account, terminal)).not.toEqual(previous.identity);
    expect(callHistoryIdentity(origin, generation)).not.toEqual(previous.identity);
    expect(callHistoryIdentity(origin, call)).not.toEqual(previous.identity);
    expect(planCallHistory({ ...known, origin: tenant, snapshot: terminal, previous })).toEqual({
      kind: 'conflict',
    });
    expect(planCallHistory({ ...known, origin: account, snapshot: terminal, previous })).toEqual({
      kind: 'conflict',
    });
    expect(planCallHistory({ ...known, snapshot: generation, previous })).toEqual({
      kind: 'conflict',
    });
    expect(planCallHistory({ ...known, snapshot: call, previous })).toEqual({ kind: 'conflict' });
  });

  it.each([
    ['zero revision', { revision: 0 }],
    ['revision overflow', { revision: 2147483648 }],
    ['fractional revision', { revision: 4.5 }],
    ['terminal without an end time', { ended_at: null }],
    ['terminal without an outcome', { outcome: null }],
    ['duration without active time', { active_at: null }],
    ['end facts on a nonterminal snapshot', { state: 'active' }],
  ] satisfies readonly [string, Partial<CallLifecycleSnapshot>][])(
    'rejects %s',
    (_reason, change) => {
      expect(planCallHistory({ ...known, snapshot: { ...terminal, ...change } })).toEqual({
        kind: 'invalid',
      });
    },
  );

  it('retains a detached, frozen snapshot for later revision decisions', () => {
    const input = { ...terminal };
    const history = accept(input);
    input.duration_ms = 1500;

    expect(history.snapshot.duration_ms).toBe(1000);
    expect(Object.isFrozen(history.snapshot)).toBe(true);
  });
});

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  prepareCall,
  transitionCall,
  applyCallEvidence,
  unknownCallEffect,
  expireCallAuthority,
  requireCallOwner,
  type CallOwner,
  type CallRecord,
  type CallAction,
} from './call-control.js';

const owner: CallOwner = Object.freeze({
  tenantId: randomUUID(),
  actorId: randomUUID(),
  authKind: 'local_cookie',
  loginSessionHash: 'fixture-session-a',
  clientInstanceId: randomUUID(),
  authorityStamp: 'revision-a',
  sessionId: randomUUID(),
  assignmentVersion: 1,
  dialogGeneration: 7,
  accountGeneration: 1,
});
function prepared(): CallRecord {
  return prepareCall({
    id: randomUUID(),
    accountId: randomUUID(),
    subjectId: randomUUID(),
    conversationId: randomUUID(),
    provider: 'whatsapp',
    owner,
    now: 1000,
  });
}
function action(
  record: CallRecord,
  verb: CallAction,
  patch: Partial<Parameters<typeof transitionCall>[0]> = {},
) {
  return transitionCall({
    record,
    owner,
    action: verb,
    expectedRevision: record.revision,
    now: 1100,
    effectId: 'effect-1',
    mediaReady: true,
    muted: false,
    ...patch,
  });
}
describe('MB4-063 pure authority and transition rules (not HTTP/DB/native evidence)', () => {
  it('prepares without a provider effect or active state', () => {
    expect(prepared()).toMatchObject({
      state: 'prepared',
      pendingEffectId: null,
      leaseUntil: 16000,
    });
  });
  it('cancels prepared without a provider effect', () => {
    expect(action(prepared(), 'cancel')).toMatchObject({
      record: { state: 'ended' },
      effect: null,
    });
  });
  it('explicit start changes to connecting, never native active', () => {
    expect(action(prepared(), 'start')).toMatchObject({
      record: { state: 'connecting', pendingEffectId: 'effect-1' },
      effect: 'start',
    });
  });
  it('cannot start before server-side media readiness', () => {
    expect(() => action(prepared(), 'start', { mediaReady: false })).toThrow('unavailable');
  });
  it.each([
    'tenantId',
    'actorId',
    'loginSessionHash',
    'clientInstanceId',
    'authorityStamp',
    'sessionId',
  ] as const)('denies another authority %s without changing the call', (field) => {
    const call = prepared();
    expect(() => action(call, 'start', { owner: { ...owner, [field]: 'other' } })).toThrow();
    expect(call.state).toBe('prepared');
  });
  it.each(['assignmentVersion', 'dialogGeneration', 'accountGeneration'] as const)(
    'denies changed %s',
    (field) => {
      expect(() => action(prepared(), 'renew', { owner: { ...owner, [field]: 2 } })).toThrow();
    },
  );
  it('rejects a stale revision before an effect', () => {
    expect(() => action(prepared(), 'start', { expectedRevision: 0 })).toThrow('state changed');
  });
  it('renewal never dials or changes state', () => {
    expect(action(prepared(), 'renew')).toMatchObject({
      record: { state: 'prepared' },
      effect: null,
    });
  });
  it('lease expiry stops renew and start', () => {
    expect(() => action(prepared(), 'renew', { now: 16000 })).toThrow();
    expect(() => action(prepared(), 'start', { now: 16000 })).toThrow();
  });
  it('explicit prepared recovery gets a new lease generation and no dial', () => {
    expect(action(prepared(), 'resume', { now: 16000 })).toMatchObject({
      record: { state: 'prepared', leaseGeneration: 2 },
      effect: null,
    });
  });
  it('another tab cannot claim a nonexpired lease', () => {
    expect(() =>
      action(prepared(), 'claim', { owner: { ...owner, clientInstanceId: randomUUID() } }),
    ).toThrow();
  });
  it('explicit claim after expiry does not inherit a started call', () => {
    const started = action(prepared(), 'start').record;
    expect(() => action(started, 'claim', { now: 17000 })).toThrow();
  });
  it('a second start is blocked before a second provider effect', () => {
    const started = action(prepared(), 'start').record;
    expect(() => action(started, 'start')).toThrow();
  });
  it('unknown outcome retains the pending identity and never redials', () => {
    const started = action(prepared(), 'start').record;
    const unknown = unknownCallEffect(started, 'effect-1');
    expect(unknown).toMatchObject({ state: 'unknown', pendingEffectId: 'effect-1' });
    expect(() => action(unknown, 'start')).toThrow();
    expect(() => action(unknown, 'resume')).toThrow();
  });
  it('incoming answer and reject are distinct from outgoing start', () => {
    const incoming: CallRecord = { ...prepared(), direction: 'incoming', state: 'ringing' };
    expect(action(incoming, 'answer').effect).toBe('answer');
    expect(action(incoming, 'reject').effect).toBe('reject');
    expect(() => action(incoming, 'start')).toThrow();
    expect(() => action(prepared(), 'answer')).toThrow();
  });
  it('native evidence alone promotes an accepted connecting call to active', () => {
    const started = action(prepared(), 'start').record;
    const active = applyCallEvidence(started, {
      callId: started.id,
      effectId: 'effect-1',
      leaseGeneration: 1,
      accountGeneration: 1,
      providerCallId: 'native-call',
      sequence: 1,
      state: 'active',
    });
    expect(active).toMatchObject({ state: 'active', pendingEffectId: null, leaseGeneration: 1 });
  });
  it('mute and hangup affect the same active identity', () => {
    const active: CallRecord = { ...prepared(), state: 'active', providerCallId: 'native-call' };
    expect(action(active, 'mute', { muted: true })).toMatchObject({
      record: { id: active.id, muted: true },
      effect: 'mute',
    });
    expect(action(active, 'hangup')).toMatchObject({ record: { id: active.id }, effect: 'hangup' });
  });
  it('revocation expires authority without a fabricated terminal state', () => {
    const started = action(prepared(), 'start').record;
    const revoked = expireCallAuthority(started, 1200);
    expect(revoked.state).toBe('connecting');
    expect(() => {
      requireCallOwner(revoked, owner, 1200);
    }).toThrow();
    expect(
      applyCallEvidence(revoked, {
        callId: started.id,
        effectId: 'effect-1',
        leaseGeneration: 1,
        accountGeneration: 1,
        providerCallId: 'native-call',
        sequence: 1,
        state: 'active',
      }),
    ).toBe(revoked);
  });
  it('terminal state is immutable against late provider active', () => {
    const ended: CallRecord = { ...prepared(), state: 'ended', pendingEffectId: 'effect-1' };
    expect(
      applyCallEvidence(ended, {
        callId: ended.id,
        effectId: 'effect-1',
        leaseGeneration: 1,
        accountGeneration: 1,
        providerCallId: 'native-call',
        sequence: 1,
        state: 'active',
      }),
    ).toBe(ended);
  });
});

import { expect, it } from 'vitest';
import {
  compareInboundTime,
  inboundCanonicalKey,
  inboundEventKey,
  InboundIdentityConflictError,
  planInboundMessage,
  type InboundMessagePlan,
  type InboundCanonicalBinding,
} from './inbound-ingest.js';

const owner = Object.freeze({
  tenantId: 'tenant-A',
  provider: 'max' as const,
  connectorId: 'connector:one',
  accountId: 'account-A',
});
const identity = Object.freeze({
  conversationId: '-9223372036854775809',
  messageId: '99999999999999999999',
});
const cutoff = '2026-11-17T00:00:00.123456Z';
const message = Object.freeze({
  identity,
  peer: Object.freeze({
    messenger: 'max' as const,
    external_peer_id: '-9223372036854775809',
    username: null,
    phone: null,
  }),
  sender: Object.freeze({
    messenger: 'max' as const,
    external_peer_id: '9223372036854775810',
    username: null,
    phone: null,
  }),
  direction: 'inbound' as const,
  source: 'live' as const,
  occurredAt: cutoff,
});
const canonicalKey = inboundCanonicalKey(owner, identity);
const binding: InboundCanonicalBinding = Object.freeze({
  canonicalKey,
  messageId: 'stored-message',
  subjectId: 'stored-subject',
  conversationId: 'stored-conversation',
  sessionId: 'original-session',
  historyGroupId: 'original-group',
});
const plan: InboundMessagePlan = Object.freeze({
  owner,
  eventId: 'event:not-a-number',
  effectiveCutoff: cutoff,
  message,
  existing: null,
});

it('I06 accepts exactly the durable microsecond cutoff', () => {
  expect(planInboundMessage(plan).kind).toBe('insert');
});
it('I06 ignores one microsecond before cutoff without canonical/contact/media work', () => {
  expect(
    planInboundMessage({
      ...plan,
      message: { ...message, occurredAt: '2026-11-17T00:00:00.123455Z' },
    }),
  ).toEqual({ kind: 'ignored-before-cutoff', eventKey: inboundEventKey(owner, plan.eventId) });
});
it('I06 accepts one microsecond after cutoff', () => {
  expect(
    planInboundMessage({
      ...plan,
      message: { ...message, occurredAt: '2026-11-17T00:00:00.123457Z' },
    }).kind,
  ).toBe('insert');
});
it('I06 denies a connected account with no durable cutoff', () => {
  expect(() => planInboundMessage({ ...plan, effectiveCutoff: null })).toThrow(
    InboundIdentityConflictError,
  );
});
it('I06 does not mutate cutoff or caller values during replay', () => {
  planInboundMessage(plan);
  planInboundMessage({ ...plan, existing: binding });
  expect(plan.effectiveCutoff).toBe(cutoff);
  expect(message.occurredAt).toBe(cutoff);
});
it('I06 compares equivalent timezone instants without rounding', () => {
  expect(compareInboundTime(cutoff, '2026-11-17T03:00:00.123456+03:00')).toBe(0);
});
it('I06 retains sub-millisecond precision across a whole-second boundary', () => {
  expect(compareInboundTime('2026-11-16T23:59:59.999999Z', '2026-11-17T00:00:00Z')).toBe(-1);
});
it('I06 compares equivalent fractional representations', () => {
  expect(compareInboundTime('2026-11-17T00:00:00.100000Z', '2026-11-17T00:00:00.1Z')).toBe(0);
});
it('I06 rejects impossible calendar dates rather than Date normalization', () => {
  expect(() => compareInboundTime('2026-02-30T00:00:00Z', cutoff)).toThrow(
    InboundIdentityConflictError,
  );
});
it('I06 rejects missing timezone and invalid cutoff', () => {
  expect(() => compareInboundTime('2026-11-17T00:00:00', cutoff)).toThrow(
    InboundIdentityConflictError,
  );
  expect(() => planInboundMessage({ ...plan, effectiveCutoff: 'invalid' })).toThrow(
    InboundIdentityConflictError,
  );
});
it('I01 event and canonical identity remain separate across live/history', () => {
  const live = planInboundMessage(plan);
  const history = planInboundMessage({
    ...plan,
    eventId: 'history-event',
    message: { ...message, source: 'history' },
    existing: binding,
  });
  expect(live).toMatchObject({ kind: 'insert', canonicalKey });
  expect(history).toMatchObject({ kind: 'duplicate', canonicalKey, binding });
  expect(live.eventKey).not.toBe(history.eventKey);
});
it('I07 late history retains original responsibility and historical group', () => {
  const result = planInboundMessage({
    ...plan,
    message: { ...message, source: 'history' },
    existing: binding,
  });
  expect(result).toMatchObject({ kind: 'duplicate', binding });
});
it('I07 first history row cannot borrow active responsibility', () => {
  expect(planInboundMessage({ ...plan, message: { ...message, source: 'history' } })).toMatchObject(
    { kind: 'insert', mayUseActiveResponsibility: false },
  );
});
it('I07 later live duplicate cannot turn historic NULL responsibility into active ownership', () => {
  expect(
    planInboundMessage({
      ...plan,
      existing: { ...binding, sessionId: null, historyGroupId: null },
    }),
  ).toMatchObject({ kind: 'duplicate', binding: { sessionId: null, historyGroupId: null } });
});
it('I08 tenant namespaces never merge identical raw identifiers', () => {
  expect(inboundCanonicalKey({ ...owner, tenantId: 'tenant-B' }, identity)).not.toBe(canonicalKey);
  expect(inboundEventKey({ ...owner, tenantId: 'tenant-B' }, plan.eventId)).not.toBe(
    inboundEventKey(owner, plan.eventId),
  );
});
it('I08 account namespaces never merge identical raw identifiers', () => {
  expect(inboundCanonicalKey({ ...owner, accountId: 'account-B' }, identity)).not.toBe(
    canonicalKey,
  );
  expect(inboundEventKey({ ...owner, accountId: 'account-B' }, plan.eventId)).not.toBe(
    inboundEventKey(owner, plan.eventId),
  );
});
it('I08 different chats preserve separate identical raw message IDs', () => {
  expect(inboundCanonicalKey(owner, { ...identity, conversationId: 'another-chat' })).not.toBe(
    canonicalKey,
  );
});
it('I08 connector rebinding preserves canonical identity and separates event identity', () => {
  expect(inboundCanonicalKey({ ...owner, connectorId: 'connector-two' }, identity)).toBe(
    canonicalKey,
  );
  expect(inboundEventKey({ ...owner, connectorId: 'connector-two' }, plan.eventId)).not.toBe(
    inboundEventKey(owner, plan.eventId),
  );
});
it('I08 signed and oversized raw IDs round-trip without Number coercion', () => {
  expect(JSON.parse(canonicalKey)).toContain(identity.conversationId);
  expect(JSON.parse(canonicalKey)).toContain(identity.messageId);
});
it('I08 delimiter and Unicode raw IDs cannot collide', () => {
  expect(inboundCanonicalKey(owner, { conversationId: 'a:b', messageId: 'c' })).not.toBe(
    inboundCanonicalKey(owner, { conversationId: 'a', messageId: 'b:c' }),
  );
  expect(inboundEventKey(owner, 'é')).not.toBe(inboundEventKey(owner, 'e\u0301'));
});
it('I08 sender stays separate from group peer', () => {
  expect(planInboundMessage(plan)).toMatchObject({
    kind: 'insert',
    peer: message.peer,
    sender: message.sender,
  });
});
it('I08 own echo cannot create a self-contact or active inbound responsibility', () => {
  expect(
    planInboundMessage({ ...plan, message: { ...message, direction: 'outbound' } }),
  ).toMatchObject({
    kind: 'insert',
    canCreatePeerContact: false,
    mayUseActiveResponsibility: false,
  });
});
it('I08 external outbound history remains outbound and historic', () => {
  expect(
    planInboundMessage({
      ...plan,
      message: { ...message, direction: 'outbound', source: 'history' },
    }),
  ).toMatchObject({
    kind: 'insert',
    direction: 'outbound',
    source: 'history',
    mayUseActiveResponsibility: false,
  });
});
it('I04 mismatched sender messenger denies the entire message plan', () => {
  expect(() =>
    planInboundMessage({
      ...plan,
      message: { ...message, sender: { ...message.sender, messenger: 'telegram' } },
    }),
  ).toThrow(InboundIdentityConflictError);
});
it('I04 mismatched peer messenger denies the entire message plan', () => {
  expect(() =>
    planInboundMessage({
      ...plan,
      message: { ...message, peer: { ...message.peer, messenger: 'telegram' } },
    }),
  ).toThrow(InboundIdentityConflictError);
});
it('I04 a conflicting owning canonical readback cannot borrow another message', () => {
  expect(() =>
    planInboundMessage({ ...plan, existing: { ...binding, canonicalKey: 'foreign' } }),
  ).toThrow(InboundIdentityConflictError);
});
it('I04 rejects empty opaque identifiers', () => {
  expect(() => inboundEventKey(owner, '')).toThrow(InboundIdentityConflictError);
});
it('I04 rejects NUL and unpaired surrogate identities', () => {
  expect(() => inboundEventKey(owner, 'bad\0id')).toThrow(InboundIdentityConflictError);
  expect(() => inboundCanonicalKey(owner, { ...identity, messageId: '\ud800' })).toThrow(
    InboundIdentityConflictError,
  );
});
it('I07 copies original canonical binding so late caller mutation cannot relabel a decision', () => {
  const existing = { ...binding };
  const result = planInboundMessage({ ...plan, existing });
  existing.sessionId = 'changed';
  expect(result).toMatchObject({ kind: 'duplicate', binding: { sessionId: 'original-session' } });
});
it('I08 copies native identities so late caller mutation cannot change the author', () => {
  const sender: { messenger: 'max'; external_peer_id: string; username: null; phone: null } = {
    ...message.sender,
  };
  const result = planInboundMessage({ ...plan, message: { ...message, sender } });
  sender.external_peer_id = 'changed';
  expect(result).toMatchObject({ kind: 'insert', sender: message.sender });
});

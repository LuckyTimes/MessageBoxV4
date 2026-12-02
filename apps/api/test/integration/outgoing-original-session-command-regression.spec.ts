import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { MessageBoxPrivateProviderReadPath } from '@app/contracts';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';
import { registerOutgoingPayloadCases } from '../fixtures/outgoing-native-payload-cases.js';
import { registerOutgoingIdempotencyCases } from '../fixtures/outgoing-native-idempotency-cases.js';

const current = originSuite(true);
it('COMMAND-001 preserves literal and atomic original server context', async () => {
  const c = current();
  c.command = { ...c.request, text: 'First\r\ne\u0301 literal' };
  const version = (await c.f.current(c.actor, c.request.subject_id)).subject_version;
  const result = await c.accepted(await c.send());
  expect(result.status).toBe('queued');
  expect(result.current_attempt_id).toBe(result.initial_attempt_id);
  await c.added();
  expect(await c.stored()).toMatchObject({
    messageId: result.message_id,
    intentId: result.intent_id,
    initialAttemptId: result.initial_attempt_id,
    currentAttemptId: result.current_attempt_id,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
    conversationId: c.request.conversation_id,
    sessionId: c.request.session_id,
    actorId: c.actor.actorId,
    text: c.request.text,
    attachments: [],
    author: { kind: 'user', user_id: c.actor.actorId, display_name: null },
    generation: c.request.dialog_generation,
    assignment: c.request.expected_assignment_version,
    version,
  });
  expect((await c.f.current(c.actor, c.request.subject_id)).subject_version).toBe(version);
});
const literals = [
  { id: 'COMMAND-002', text: '😀'.repeat(65536), status: 202 },
  { id: 'COMMAND-004', text: 'x'.repeat(65537), status: 400 },
  { id: 'COMMAND-005', key: 'abcdefgh', status: 202 },
  { id: 'COMMAND-006', key: 'a'.repeat(128), status: 202 },
  { id: 'COMMAND-007', key: 'a'.repeat(7), status: 400 },
  { id: 'COMMAND-008', key: 'a'.repeat(129), status: 400 },
  { id: 'COMMAND-010', key: 'prefix\0key', status: 400 },
  { id: 'COMMAND-011', text: 'before\0after', status: 400 },
  { id: 'COMMAND-012', text: '\ud800', status: 400 },
  { id: 'COMMAND-013', text: ' \t\n\r\v ', status: 422 },
  { id: 'COMMAND-014', text: '\f', status: 202 },
  { id: 'COMMAND-015', text: '\u00a0\ufeff', status: 202 },
] as const;
it.each(literals)('$id literal bounds and persisted effects', async (row) => {
  const c = current();
  c.command = {
    ...c.request,
    ...('text' in row ? { text: row.text } : { idempotency_key: row.key }),
  };
  const response = await c.send();
  if (row.status === 202) {
    await c.accepted(response);
    await c.added();
    expect((await c.stored()).text).toBe(c.request.text);
  } else {
    await c.denied(response, row.status);
    await c.unchanged();
  }
});
it('COMMAND-003 escaped astral65536 JSON passes route-only1MiB parser', async () => {
  const c = current();
  c.command = { ...c.request, text: '😀'.repeat(65536) };
  const body = JSON.stringify(c.request).replaceAll('😀', '\\ud83d\\ude00');
  expect(Buffer.byteLength(body)).toBeLessThan(1048576);
  expect(Buffer.byteLength(body)).toBeGreaterThan(102400);
  await c.accepted(await c.track(c.f.client.raw('messages', body, c.f.client.headers(c.actor))));
  await c.added();
  expect((await c.stored()).text).toBe(c.request.text);
});
it('COMMAND-009 keys preserve exact Unicode bytes without normalization', async () => {
  const c = current();
  c.command = { ...c.request, idempotency_key: 'éééé' };
  expect(Buffer.byteLength(c.request.idempotency_key)).toBe(8);
  const first = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  c.command = { ...c.request, idempotency_key: 'e\u0301'.repeat(4) };
  const second = await c.accepted(await c.send());
  await c.added();
  expect(second.intent_id).not.toBe(first.intent_id);
  expect((await c.stored()).intentId).toBe(second.intent_id);
});
it('COMMAND-019 partial/null/unsafe consent pair rejects before persistence', async () => {
  const c = current();
  for (const pair of [
    { consent_id: randomUUID() },
    { consent_version: 1 },
    { consent_id: null, consent_version: null },
    { consent_id: randomUUID(), consent_version: 9007199254740992 },
  ]) {
    await c.denied(await c.send({ ...c.request, ...pair }), 400);
    await c.unchanged();
  }
});
it('COMMAND-020 strict body and query reject unknown fields', async () => {
  const c = current();
  await c.denied(await c.send({ ...c.request, extra: true }), 400);
  await c.denied(await c.track(c.f.client.post(c.actor, 'messages?extra=true', c.request)), 400);
  await c.unchanged();
});
it('COMMAND-021 malformed JSON gives safe400', async () => {
  const c = current();
  await c.denied(
    await c.track(c.f.client.raw('messages', '{"text":', c.f.client.headers(c.actor))),
    400,
  );
  await c.unchanged();
});
it('COMMAND-022 outgoing over1MiB gives safe413', async () => {
  const c = current();
  await c.denied(await c.send({ ...c.request, text: 'x'.repeat(1048576) }), 413);
  await c.unchanged();
});
it('COMMAND-024 actual original receipt take distinguishes small and over16KiB', async () => {
  const c = current(),
    offset = c.f.client.events.length;
  const path = MessageBoxPrivateProviderReadPath.replace('/api/v1/', '');
  const small = '{}';
  const response = await c.track(
    c.f.client.raw(path, small, { 'content-type': 'application/json' }),
  );
  const first = await c.denied(response, 401);
  expect(c.f.client.events.slice(offset).filter((e) => e.type === 'receipt-capture')).toEqual([
    {
      type: 'receipt-capture',
      requestId: first.error.correlationId,
      count: Buffer.byteLength(small),
    },
  ]);
  const large = JSON.stringify({ padding: 'x'.repeat(16385) });
  const second = await c.denied(
    await c.track(c.f.client.raw(path, large, { 'content-type': 'application/json' })),
    401,
  );
  expect(
    c.f.client.events
      .slice(offset)
      .filter((e) => e.type === 'receipt-capture' && e.requestId === second.error.correlationId),
  ).toEqual([]);
  await c.unchanged();
});
it('COMMAND-043 multiple attachment references reject400', async () => {
  const c = current();
  await c.denied(await c.send({ ...c.request, attachment_ids: [randomUUID(), randomUUID()] }), 400);
  await c.unchanged();
});
registerOutgoingPayloadCases(current);
registerOutgoingIdempotencyCases(current);

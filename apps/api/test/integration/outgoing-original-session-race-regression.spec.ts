import { expect, it } from 'vitest';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';
import {
  arm,
  witness,
  prepareMutation,
  verifyMutation,
  outgoingCount,
} from '../fixtures/outgoing-native-race-support.js';
const current = originSuite(true);
it('AUTHORITY-001 valid origin without local cookie denies401', async () => {
  const c = current(),
    headers = c.f.client.headers(c.actor);
  delete headers['cookie'];
  await c.denied(
    await c.track(c.f.client.raw('messages', JSON.stringify(c.request), headers)),
    401,
  );
  await c.unchanged();
});
it('AUTHORITY-003 bearer plus genuine cookie denies403 without fallback', async () => {
  const c = current();
  await c.denied(
    await c.track(
      c.f.client.raw('messages', JSON.stringify(c.request), {
        ...c.f.client.headers(c.actor),
        authorization: 'Bearer claimed-integration',
      }),
    ),
    403,
  );
  await c.unchanged();
});
it('AUTHORITY-004 valid-origin claimed bearer only denies403; no genuine SDK principal claim', async () => {
  const c = current(),
    headers = c.f.client.headers(c.actor);
  delete headers['cookie'];
  await c.denied(
    await c.track(
      c.f.client.raw('messages', JSON.stringify(c.request), {
        ...headers,
        authorization: 'Bearer claimed-history-only-integration',
      }),
    ),
    403,
  );
  await c.unchanged();
});
it('AUTHORITY-021 synthetic disabled then archived account denies accepted replay', async () => {
  const c = current();
  await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await c.setting('account-enabled', c.request.account_id, false);
  await c.denied(await c.send(), 404);
  await c.unchanged();
  await c.setting('account-archived', c.request.account_id, true);
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it('AUTHORITY-039 synthetic disabled archived account denies new send', async () => {
  const c = current();
  await c.setting('account-enabled', c.request.account_id, false);
  await c.setting('account-archived', c.request.account_id, true);
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it.each([
  { id: 'RACE-001', different: false },
  { id: 'RACE-002', different: true },
] as const)('$id concurrent common key has exactly one durable send', async (row) => {
  const c = current(),
    offset = await arm(c, 'send'),
    first = c.send();
  const holder = await c.f.client.wait('paused', offset);
  const second = c.send(
    row.different ? { ...c.request, text: 'Concurrent distinct literal' } : c.request,
  );
  await witness(c, holder, offset);
  await c.f.client.control({ type: 'release' });
  const winner = await c.accepted(await first);
  if (row.different) await c.denied(await second, 409);
  else expect(await c.accepted(await second)).toEqual(winner);
  await c.added();
  expect((await c.stored()).text).toBe(c.request.text);
});
const races = [
  { id: 'RACE-003', kind: 'takeover', sendFirst: true },
  { id: 'RACE-004', kind: 'takeover', sendFirst: false },
  { id: 'RACE-005', kind: 'close', sendFirst: true },
  { id: 'RACE-006', kind: 'close', sendFirst: false },
  { id: 'RACE-007', kind: 'transfer', sendFirst: true },
  { id: 'RACE-008', kind: 'transfer', sendFirst: false },
  { id: 'RACE-009', kind: 'policy', sendFirst: true },
  { id: 'RACE-010', kind: 'policy', sendFirst: false },
  { id: 'RACE-011', kind: 'account', sendFirst: true },
  { id: 'RACE-012', kind: 'account', sendFirst: false },
] as const;
it.each(races)('$id genuine $kind against outgoing lock order', async (row) => {
  const c = current(),
    mutate = await prepareMutation(c, row.kind);
  const operation = row.sendFirst
    ? 'send'
    : row.kind === 'takeover' || row.kind === 'close'
      ? 'session'
      : row.kind;
  const stage = row.sendFirst
    ? 'authorized'
    : row.kind === 'policy'
      ? 'policy'
      : row.kind === 'account'
        ? 'account'
        : 'authorized';
  const offset = await arm(c, operation, stage);
  if (row.sendFirst) {
    const send = c.send(),
      holder = await c.f.client.wait('paused', offset),
      change = mutate();
    await witness(c, holder, offset);
    await c.f.client.control({ type: 'release' });
    const accepted = await c.accepted(await send);
    await verifyMutation(c, row.kind, await change);
    await outgoingCount(c, 1);
    expect(await c.stored()).toMatchObject({
      messageId: accepted.message_id,
      sessionId: c.request.session_id,
      actorId: c.actor.actorId,
      author: { kind: 'user', user_id: c.actor.actorId, display_name: null },
      version: c.request.expected_version,
      assignment: c.request.expected_assignment_version,
      generation: c.request.dialog_generation,
      accountId: c.request.account_id,
      conversationId: c.request.conversation_id,
    });
  } else {
    const change = mutate(),
      holder = await c.f.client.wait('paused', offset),
      send = c.send();
    await witness(c, holder, offset);
    await c.f.client.control({ type: 'release' });
    await verifyMutation(c, row.kind, await change);
    await c.denied(await send, row.kind === 'policy' || row.kind === 'account' ? 404 : 409);
    await outgoingCount(c, 0);
  }
});

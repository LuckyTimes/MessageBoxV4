import { expect, it } from 'vitest';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { outgoingSuite } from '../fixtures/outgoing-native-case.js';
import { recordOutgoingEvidence } from '../fixtures/outgoing-native-race-support.js';

const current = outgoingSuite();
it.each([
  { id: 'FAULT-001', stage: 'message' },
  { id: 'FAULT-002', stage: 'attempt' },
  { id: 'FAULT-003', stage: 'outbox' },
  { id: 'FAULT-004', stage: 'command' },
  { id: 'FAULT-005', stage: 'change-intent' },
] as const)(
  '$id controlled application fault after actual SQL rolls all writes back',
  async (row) => {
    const c = current(),
      offset = c.f.client.events.length;
    await c.f.client.control({
      type: 'arm',
      action: 'fault',
      operation: 'send',
      stage: row.stage,
      tenantId: c.actor.tenantId,
      subjectId: c.request.subject_id,
      accountId: c.request.account_id,
    });
    await c.denied(await c.send(), 503);
    await c.unchanged();
    const faults = c.f.client.events.slice(offset).filter((e) => e.type === 'fault');
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ stage: row.stage });
    expect(Number.isSafeInteger(faults[0]?.pid)).toBe(true);
    expect(
      c.f.client.events
        .slice(offset)
        .filter((e) => e.type === 'commit' && e.operationId === faults[0]?.operationId),
    ).toEqual([]);
  },
);
it('FAULT-006 actual COMMIT then exact request socket drop has independent durable outcome', async () => {
  const c = current(),
    offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    action: 'drop',
    operation: 'send',
    stage: 'committed',
    tenantId: c.actor.tenantId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  await expect(c.send()).rejects.toThrow();
  const drop = await c.f.client.wait('dropped', offset),
    pid = z.int().positive().parse(drop.pid);
  const requestId = z.uuid().parse(drop.requestId),
    events = c.f.client.events.slice(offset);
  expect(events.find((e) => e.type === 'commit' && e.requestId === requestId)).toMatchObject({
    pid,
    operationId: drop.operationId,
  });
  expect(events.find((e) => e.type === 'scope' && e.requestId === requestId)).toMatchObject({
    pid,
    operationId: drop.operationId,
    actorId: c.actor.actorId,
    tenantId: c.actor.tenantId,
  });
  const durable = await c.f.state.independentStored(c.scope, c.request.idempotency_key);
  expect(durable.pid).not.toBe(pid);
  expect(durable.stored.status).toBe('queued');
  await c.added();
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual({
    intent_id: durable.stored.intentId,
    message_id: durable.stored.messageId,
    initial_attempt_id: durable.stored.initialAttemptId,
    current_attempt_id: durable.stored.currentAttemptId,
    status: 'queued',
  });
  await c.unchanged();
  await recordOutgoingEvidence(c, {
    kind: 'commit-before-ack',
    requestId,
    commitPid: pid,
    independentPid: durable.pid,
    intentId: durable.stored.intentId,
    messageId: durable.stored.messageId,
  });
});
it('FAULT-007 actual pre-COMMIT connection end gives unknown-safe response with zero effects', async () => {
  const c = current(),
    offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    action: 'disconnect',
    operation: 'send',
    stage: 'before-commit',
    tenantId: c.actor.tenantId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  const response = await c.denied(await c.send(), 409);
  expect(response.error.code).toBe('COMMAND_OUTCOME_UNKNOWN');
  await c.unchanged();
  const events = c.f.client.events.slice(offset),
    closed = events.find((e) => e.type === 'connection-closed');
  expect(closed).toMatchObject({
    requestId: response.error.correlationId,
  });
  expect(events.find((e) => e.type === 'scope' && e.requestId === closed?.requestId)).toMatchObject(
    {
      pid: closed?.pid,
      operationId: closed?.operationId,
      actorId: c.actor.actorId,
      tenantId: c.actor.tenantId,
    },
  );
  expect(
    events.filter((e) => e.type === 'commit' && e.operationId === closed?.operationId),
  ).toEqual([]);
});
it('FAULT-008 copied scope and copied proof deny after genuine authenticated control', async () => {
  const c = current();
  await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  for (const row of [
    { mode: 'scope-copy', status: 503 },
    { mode: 'proof-copy', status: 401 },
  ] as const) {
    c.command = { ...c.request, idempotency_key: randomUUID() };
    const offset = c.f.client.events.length;
    await c.f.client.control({
      type: 'proof',
      mode: row.mode,
      cookie: c.actor.cookie,
      csrf: c.actor.csrf,
      tenantId: c.actor.tenantId,
      actorId: c.actor.actorId,
      subjectId: c.request.subject_id,
      accountId: c.request.account_id,
    });
    await c.denied(await c.send(), row.status);
    await c.unchanged();
    expect(
      c.f.client.events
        .slice(offset)
        .filter((e) => e.type === 'scope' && e.operationId?.startsWith('outgoing:')),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actorId: c.actor.actorId,
          tenantId: c.actor.tenantId,
        }),
      ]),
    );
  }
});

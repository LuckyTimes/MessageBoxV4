import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, it, expect } from 'vitest';
import {
  openDeliveryNativeFixture,
  type DeliveryNativeFixture,
} from '../fixtures/delivery-native-fixture.js';
import { DeliveryCase } from '../fixtures/delivery-native-case.js';
let fixture: DeliveryNativeFixture | undefined;
function current(): DeliveryNativeFixture {
  if (!fixture) throw new Error('Delivery fixture unavailable');
  return fixture;
}
beforeAll(async () => {
  fixture = await openDeliveryNativeFixture();
}, 30000);
afterAll(async () => {
  if (fixture) await fixture.close();
}, 30000);
it('RECOVERY-002 unknown denies retry and unavailable lookup preserves old key', async () => {
  const c = await DeliveryCase.create(current(), 'unknown'),
    before = await c.snapshot();
  expect((await c.retry()).status).toBe(409);
  await c.lookup('unavailable');
  expect((await c.reconcile()).ok).toBe(false);
  expect(await c.snapshot()).toEqual(before);
  expect((await c.status()).status).toBe('unknown');
}, 30000);
it('RECOVERY-003 timeout preserves unknown without new attempt', async () => {
  const c = await DeliveryCase.create(current(), 'unknown'),
    before = await c.snapshot();
  await c.lookup('timeout');
  expect((await c.reconcile()).ok).toBe(false);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-004 original-key reconciliation persists accepted and survives restart', async () => {
  const c = await DeliveryCase.create(current(), 'unknown');
  await c.lookup('accepted', false);
  expect(await c.reconcile()).toMatchObject({ ok: true, status: 'accepted' });
  const before = await c.snapshot();
  await c.f.restart();
  expect((await c.status()).status).toBe('accepted');
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it.each(['accepted', 'delivered'] as const)(
  'RECOVERY-005 %s forbids retry',
  async (outcome) => {
    const c = await DeliveryCase.create(current());
    expect(
      (
        await c.receive({
          outcome,
          failureReason: null,
          failureRetryable: false,
          deliverySupported: outcome === 'delivered' ? true : null,
        })
      ).ok,
    ).toBe(true);
    const before = await c.snapshot();
    expect((await c.retry()).status).toBe(409);
    expect(await c.snapshot()).toEqual(before);
  },
  30000,
);
it('RECOVERY-006 nonretryable failed rejects without lookup', async () => {
  const c = await DeliveryCase.create(current());
  expect((await c.receive({ failureRetryable: false })).ok).toBe(true);
  const before = await c.snapshot();
  expect((await c.retry()).status).toBe(409);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-007 failed with unavailable by-key cannot retry', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('unavailable');
  const before = await c.snapshot();
  expect((await c.retry()).status).toBe(503);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-008 genuine success returned by retry lookup commits without new attempt', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('accepted', false);
  expect((await c.retry()).status).toBe(409);
  expect(await c.status()).toMatchObject({ status: 'accepted', conflict: true, retryable: false });
  expect((await c.snapshot()).rows).toHaveLength(1);
}, 30000);
it('RECOVERY-009 exact receipt duplicate makes no new effects', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  const before = await c.snapshot();
  expect(await c.receive()).toMatchObject({ ok: true, inserted: false, changed: false });
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it.each([
  ['failed', 'accepted'],
  ['accepted', 'failed'],
] as const)(
  'RECOVERY-010 collision order %s/%s retains both genuine variants',
  async (first, second) => {
    const c = await DeliveryCase.create(current());
    await c.receive({
      outcome: first,
      failureReason: first === 'failed' ? 'provider_failed' : null,
      failureRetryable: first === 'failed',
    });
    await c.receive({
      outcome: second,
      failureReason: second === 'failed' ? 'provider_failed' : null,
      failureRetryable: second === 'failed',
    });
    expect(await c.status()).toMatchObject({
      status: 'accepted',
      conflict: true,
      retryable: false,
    });
    expect((await c.snapshot()).facts).toBe(2);
  },
  30000,
);
it('RECOVERY-011 delivered dominates late accepted and failed facts', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive({
    outcome: 'delivered',
    failureReason: null,
    failureRetryable: false,
    deliverySupported: true,
  });
  await c.receive({
    eventId: randomUUID(),
    outcome: 'accepted',
    failureReason: null,
    failureRetryable: false,
  });
  await c.receive({ eventId: randomUUID() });
  expect(await c.status()).toMatchObject({ status: 'delivered', conflict: true, retryable: false });
}, 30000);
it('RECOVERY-012 durable no-initiation prerequisite permits one retry without lookup', async () => {
  const c = await DeliveryCase.create(current());
  expect(
    (
      await c.receive({
        evidenceKind: 'dispatch_no_initiation',
        messageId: c.sent.message_id,
        attemptId: c.sent.initial_attempt_id,
        attemptRevision: 0,
        failureReason: 'account_disconnected',
      })
    ).ok,
  ).toBe(true);
  await c.lookup('unavailable');
  const response = await c.accepted();
  expect(response.status).toBe('queued');
  expect((await c.snapshot()).rows).toHaveLength(2);
}, 30000);
it('RECOVERY-013 concurrent different keys create only one next attempt', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const responses = await Promise.all([c.retry(), c.retry()]);
  expect(responses.map((r) => r.status).sort()).toEqual([202, 409]);
  expect((await c.snapshot()).rows).toHaveLength(2);
}, 30000);
it('RECOVERY-015 changed command payload conflicts before effects', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const body = c.body();
  expect((await c.retry(body)).status).toBe(202);
  const before = await c.snapshot();
  expect((await c.retry({ ...body, expected_attempt_id: randomUUID() })).status).toBe(409);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-016 old attempt success after retry suppresses further retry without relabelling current', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const result = await c.accepted();
  await c.receive({
    eventId: randomUUID(),
    outcome: 'accepted',
    failureReason: null,
    failureRetryable: false,
  });
  expect(await c.status()).toMatchObject({
    status: 'accepted',
    current_attempt_id: result.retry_attempt_id,
    current_attempt_status: 'queued',
    retryable: false,
  });
}, 30000);
it('RECOVERY-017 late receipt survives account disabled independently of new retry readiness', async () => {
  const c = await DeliveryCase.create(current());
  await c.f.state.setting({
    kind: 'account-enabled',
    tenantId: c.actor.tenantId,
    id: c.command.account_id,
    value: false,
  });
  try {
    expect(
      (await c.receive({ outcome: 'accepted', failureReason: null, failureRetryable: false })).ok,
    ).toBe(true);
    expect((await c.retry()).status).not.toBe(202);
  } finally {
    await c.f.state.setting({
      kind: 'account-enabled',
      tenantId: c.actor.tenantId,
      id: c.command.account_id,
      value: true,
    });
  }
  expect((await c.status()).status).toBe('accepted');
}, 30000);
it('RECOVERY-018 closed original session denies status and retry', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  expect((await c.f.session(c.actor, c.command.subject_id, 'close')).status).toBe(200);
  const before = await c.snapshot();
  expect((await c.retry()).status).not.toBe(202);
  expect(
    (await c.f.client.get(c.actor, 'messages/' + c.sent.message_id + '/delivery')).status,
  ).not.toBe(200);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-019 foreign tenant and arbitrary provider fields never disclose or mutate', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  const before = await c.snapshot();
  expect(
    (await c.f.client.get(c.f.principals.foreign, 'messages/' + c.sent.message_id + '/delivery'))
      .status,
  ).not.toBe(200);
  expect(
    (
      await c.f.client.post(
        c.f.principals.foreign,
        'messages/' + c.sent.message_id + '/retry',
        c.body(),
      )
    ).status,
  ).not.toBe(202);
  expect((await c.retry({ ...c.body(), provider_key: randomUUID() })).status).toBe(400);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-020 unsupported delivery capability remains accepted with truthful note', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive({
    outcome: 'accepted',
    failureReason: null,
    failureRetryable: false,
    deliverySupported: false,
    deliveryNote: 'delivery_unsupported',
  });
  expect(await c.status()).toMatchObject({
    status: 'accepted',
    delivery_note: 'delivery_unsupported',
  });
  expect(
    (
      await c.receive({
        eventId: randomUUID(),
        outcome: 'delivered',
        failureReason: null,
        failureRetryable: false,
        deliverySupported: false,
      })
    ).ok,
  ).toBe(false);
  expect((await c.status()).status).toBe('accepted');
}, 30000);

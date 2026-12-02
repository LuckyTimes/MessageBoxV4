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
it('RECOVERY-021 early external-only receipt precedes canonical message and survives restart', async () => {
  const c = await DeliveryCase.create(current()),
    externalId = randomUUID();
  expect(
    await c.receive({
      providerKey: null,
      externalId,
      outcome: 'delivered',
      failureReason: null,
      failureRetryable: false,
      deliverySupported: true,
    }),
  ).toMatchObject({ ok: true, pending: true });
  await c.f.restart();
  const command = { ...c.command, idempotency_key: randomUUID() },
    sent = await c.f.accept(c.actor, command);
  const event = await c.state.dispatched(c.actor.tenantId, sent.message_id);
  const later = new DeliveryCase(c.f, command, sent, event);
  await later.lookup('accepted', false, externalId);
  expect(await later.reconcile()).toMatchObject({ ok: true, status: 'delivered' });
  expect((await later.snapshot()).rows).toHaveLength(1);
  expect((await later.status()).initial_attempt_id).toBe(sent.initial_attempt_id);
}, 30000);
it('RECOVERY-022 same external ID in distinct conversations never merges messages', async () => {
  const first = await DeliveryCase.create(current()),
    second = await DeliveryCase.create(current()),
    externalId = randomUUID();
  await first.lookup('accepted', false, externalId);
  expect((await first.reconcile()).ok).toBe(true);
  await second.lookup('accepted', false, externalId);
  expect((await second.reconcile()).ok).toBe(true);
  expect((await first.status()).conflict).toBe(false);
  expect((await second.status()).conflict).toBe(false);
  expect(first.sent.message_id).not.toBe(second.sent.message_id);
}, 30000);
it('RECOVERY-023 mismatched conversation cannot project genuine receipt onto attempt', async () => {
  const c = await DeliveryCase.create(current()),
    before = await c.snapshot();
  expect(
    await c.receive({
      conversationId: randomUUID(),
      outcome: 'accepted',
      failureReason: null,
      failureRetryable: false,
    }),
  ).toMatchObject({ ok: true, pending: true });
  expect((await c.snapshot()).rows).toEqual(before.rows);
  expect((await c.status()).status).toBe('sending');
}, 30000);
it('RECOVERY-024 native-origin mismatch stays pending without rebinding original attempt', async () => {
  const c = await DeliveryCase.create(current()),
    before = await c.snapshot();
  expect(
    await c.receive({
      nativeIdentityFingerprint: '0'.repeat(64),
      outcome: 'accepted',
      failureReason: null,
      failureRetryable: false,
    }),
  ).toMatchObject({ ok: true, pending: true });
  expect((await c.snapshot()).rows).toEqual(before.rows);
}, 30000);
it('RECOVERY-025 cutoff fences trusted late receipts and prevents message resurrection', async () => {
  const c = await DeliveryCase.create(current());
  await c.f.state.cutoff(c.actor.tenantId, c.command.account_id, '2099-01-01T00:00:00.000Z');
  try {
    expect(
      await c.receive({ outcome: 'accepted', failureReason: null, failureRetryable: false }),
    ).toMatchObject({ ok: true, pending: true });
    expect((await c.snapshot()).rows[0]?.status).toBe('sending');
  } finally {
    await c.f.state.cutoff(c.actor.tenantId, c.command.account_id, '1970-01-01T00:00:00.000Z');
  }
}, 30000);
it('RECOVERY-026 current group revocation denies committed retry replay', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const body = c.body();
  expect((await c.retry(body)).status).toBe(202);
  expect((await c.f.groups(c.f.principals.admin, c.actor.actorId, [])).status).toBe(200);
  try {
    const before = await c.snapshot();
    expect([403, 404, 409]).toContain((await c.retry(body)).status);
    expect(await c.snapshot()).toEqual(before);
  } finally {
    expect((await c.f.groups(c.f.principals.admin, c.actor.actorId, c.actor.groupIds)).status).toBe(
      200,
    );
  }
}, 30000);
it('RECOVERY-027 fresh working session cannot retry an original failed message', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  expect((await c.f.session(c.actor, c.command.subject_id, 'close')).status).toBe(200);
  expect((await c.f.session(c.actor, c.command.subject_id, 'start')).status).toBe(200);
  const before = await c.snapshot();
  expect([403, 404, 409]).toContain((await c.retry()).status);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-028 Authorization header cannot fall back to cookie', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  const before = await c.snapshot();
  const headers = { ...c.f.client.headers(c.actor), authorization: randomUUID() };
  const response = await c.f.client.raw(
    'messages/' + c.sent.message_id + '/retry',
    JSON.stringify(c.body()),
    headers,
  );
  expect(response.status).toBe(403);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-029 genuine late external identity is canonical only for initial attempt', async () => {
  const c = await DeliveryCase.create(current()),
    externalId = randomUUID();
  await c.lookup('accepted', false, externalId);
  expect((await c.reconcile()).ok).toBe(true);
  const row = await c.f.access.database.admin.query(
    'SELECT external_id FROM messaging.messages WHERE tenant_id=$1 AND id=$2',
    [c.actor.tenantId, c.sent.message_id],
  );
  expect(row.rows).toEqual([{ external_id: externalId }]);
  expect((await c.snapshot()).rows).toHaveLength(1);
}, 30000);
it('RECOVERY-030 projection never changes independent read facts', async () => {
  const c = await DeliveryCase.create(current());
  const before = await c.f.access.database.admin.query(
    'SELECT (SELECT count(*)::int FROM messaging.message_reads WHERE tenant_id=$1) AS local,(SELECT count(*)::int FROM messaging.provider_read_watermarks WHERE tenant_id=$1) AS provider',
    [c.actor.tenantId],
  );
  await c.receive({
    outcome: 'accepted',
    failureReason: null,
    failureRetryable: false,
    deliverySupported: null,
    deliveryNote: 'delivery_unverified',
  });
  expect(await c.status()).toMatchObject({
    status: 'accepted',
    delivery_note: 'delivery_unverified',
  });
  const after = await c.f.access.database.admin.query(
    'SELECT (SELECT count(*)::int FROM messaging.message_reads WHERE tenant_id=$1) AS local,(SELECT count(*)::int FROM messaging.provider_read_watermarks WHERE tenant_id=$1) AS provider',
    [c.actor.tenantId],
  );
  expect(after.rows).toEqual(before.rows);
}, 30000);

import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { MessageBoxDeliveryResponse, MessageBoxDeliveryRetryResponse } from '@app/contracts';
import {
  openDeliveryNativeFixture,
  type DeliveryNativeFixture,
} from '../fixtures/delivery-native-fixture.js';
import { DeliveryNativeState } from '../fixtures/delivery-native-state.js';
let fixture: DeliveryNativeFixture | undefined;
beforeAll(async () => {
  fixture = await openDeliveryNativeFixture();
}, 30000);
afterAll(async () => {
  if (fixture) await fixture.close();
}, 30000);
it('RECOVERY-001 persists real admitted failure then retries and replays one canonical message', async () => {
  if (!fixture) throw new Error('Delivery fixture unavailable');
  const f = fixture,
    actor = f.principals.sender,
    command = await f.command(actor);
  const sent = await f.accept(actor, command),
    state = new DeliveryNativeState(f.access.database.admin);
  const event = await state.dispatched(actor.tenantId, sent.message_id);
  const offset = f.client.events.length;
  await f.client.control({
    type: 'delivery',
    action: 'receive',
    event,
    cookie: actor.cookie,
    csrf: actor.csrf,
  });
  expect(
    f.client.events
      .slice(offset)
      .filter((e) => e.type === 'delivery-result')
      .at(-1)?.result,
  ).toMatchObject({ ok: true, inserted: true, changed: true });
  const status = await f.client.get(actor, 'messages/' + sent.message_id + '/delivery');
  expect(status.status).toBe(200);
  expect(MessageBoxDeliveryResponse.parse(await status.json())).toMatchObject({
    status: 'failed',
    retryable: true,
  });
  await f.client.control({
    type: 'delivery',
    action: 'lookup',
    outcome: 'failed',
    retryable: true,
  });
  const retry = {
    subject_id: command.subject_id,
    account_id: command.account_id,
    conversation_id: command.conversation_id,
    session_id: command.session_id,
    expected_version: command.expected_version,
    expected_assignment_version: command.expected_assignment_version,
    dialog_generation: command.dialog_generation,
    expected_attempt_id: sent.current_attempt_id,
    idempotency_key: randomUUID(),
  };
  const response = await f.client.post(actor, 'messages/' + sent.message_id + '/retry', retry);
  expect(response.status).toBe(202);
  const result = MessageBoxDeliveryRetryResponse.parse(await response.json());
  expect(result).toMatchObject({
    status: 'queued',
    initial_attempt_id: sent.initial_attempt_id,
    message_id: sent.message_id,
  });
  expect(result.retry_attempt_id).not.toBe(sent.initial_attempt_id);
  expect(result.intent_id).not.toBe(sent.intent_id);
  const replay = await f.client.post(actor, 'messages/' + sent.message_id + '/retry', retry);
  expect(replay.status).toBe(202);
  expect(await replay.json()).toEqual(result);
  expect(await state.rows(actor.tenantId, sent.message_id)).toHaveLength(2);
  await f.restart();
  const restarted = await f.client.get(actor, 'messages/' + sent.message_id + '/delivery');
  expect(restarted.status).toBe(200);
  expect(MessageBoxDeliveryResponse.parse(await restarted.json())).toMatchObject({
    current_attempt_id: result.retry_attempt_id,
    initial_attempt_id: sent.initial_attempt_id,
    status: 'queued',
  });
}, 30000);

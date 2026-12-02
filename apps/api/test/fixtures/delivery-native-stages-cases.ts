import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  MessageBoxDeliveryResponse,
  MessageBoxHistoryResponse,
  type MessageBoxOutgoingCommandResponse,
} from '@app/contracts';
import type { DeliveryNativeFixture } from './delivery-native-fixture.js';
import { DeliveryNativeState } from './delivery-native-state.js';
import { DeliveryCase } from './delivery-native-case.js';
type FixtureGetter = () => DeliveryNativeFixture;
type Status = MessageBoxOutgoingCommandResponse['status'];
async function prepareStage(f: DeliveryNativeFixture, status: Status) {
  const command = await f.command(),
    actor = f.principals.sender,
    sent = await f.accept(actor, command);
  if (status !== 'queued') {
    const state = new DeliveryNativeState(f.access.database.admin);
    const event = await state.dispatched(
      actor.tenantId,
      sent.message_id,
      status === 'unknown' ? 'unknown' : 'sending',
    );
    if (status === 'failed' || status === 'accepted' || status === 'delivered') {
      const c = new DeliveryCase(f, command, sent, event);
      expect(
        (
          await c.receive({
            outcome: status,
            failureReason: status === 'failed' ? 'provider_failed' : null,
            failureRetryable: status === 'failed',
            deliverySupported: status === 'delivered' ? true : null,
          })
        ).ok,
      ).toBe(true);
    }
  }
  const stored = await f.state.stored(
    f.state.scope(actor.tenantId, actor.actorId, command),
    command.idempotency_key,
  );
  return { command, sent, status, stored };
}
export function registerDeliveryStages(current: FixtureGetter): void {
  it('RECOVERY-043 all six durable statuses preserve original projection through process restart', async () => {
    const f = current(),
      stages = [];
    for (const status of [
      'queued',
      'sending',
      'accepted',
      'delivered',
      'failed',
      'unknown',
    ] as const)
      stages.push(await prepareStage(f, status));
    await f.restart();
    for (const stage of stages) {
      const response = await f.client.get(
        f.principals.sender,
        'messages/' + stage.sent.message_id + '/delivery',
      );
      expect(response.status).toBe(200);
      expect(MessageBoxDeliveryResponse.parse(await response.json())).toMatchObject({
        status: stage.status,
        initial_attempt_id: stage.sent.initial_attempt_id,
        current_attempt_id: stage.sent.initial_attempt_id,
      });
      expect(
        await f.state.stored(
          f.state.scope(f.principals.sender.tenantId, f.principals.sender.actorId, stage.command),
          stage.command.idempotency_key,
        ),
      ).toEqual(stage.stored);
    }
  }, 30000);
}
export function registerDeliveryAttachment(current: FixtureGetter): void {
  it('RECOVERY-044 retry keeps one canonical attachment reference and literal content', async () => {
    const f = current(),
      actor = f.principals.sender,
      command = { ...(await f.command()), attachment_ids: [randomUUID()], text: 'Literal\r\né 😀' };
    await f.client.control({
      type: 'payload',
      subjectId: command.subject_id,
      mode: 'document',
      bytes: 1024,
    });
    const sent = await f.accept(actor, command),
      state = new DeliveryNativeState(f.access.database.admin),
      event = await state.dispatched(actor.tenantId, sent.message_id);
    const c = new DeliveryCase(f, command, sent, event);
    await c.receive();
    await c.lookup('failed');
    await c.accepted();
    const stored = await f.state.stored(
      f.state.scope(actor.tenantId, actor.actorId, command),
      command.idempotency_key,
    );
    expect(stored).toMatchObject({
      messageId: sent.message_id,
      attachments: command.attachment_ids,
      text: command.text,
      author: { kind: 'user', user_id: actor.actorId, display_name: null },
    });
    expect((await c.snapshot()).counts['messages']).toBe('1');
    expect((await c.snapshot()).rows).toHaveLength(2);
  }, 30000);
}
export function registerDeliveryHistory(current: FixtureGetter): void {
  it('RECOVERY-045 late delivery preserves group sender and unsupported history fallback', async () => {
    const c = await DeliveryCase.create(current()),
      sender = { external_peer_id: randomUUID(), username: null, phone: null };
    await c.f.access.database.admin.query(
      "UPDATE messaging.conversations SET kind='group' WHERE tenant_id=$1 AND id=$2",
      [c.actor.tenantId, c.command.conversation_id],
    );
    await c.f.access.database.admin.query(
      'UPDATE messaging.messages SET sender=$3::jsonb,content=$4::jsonb WHERE tenant_id=$1 AND id=$2',
      [
        c.actor.tenantId,
        c.sent.message_id,
        JSON.stringify(sender),
        JSON.stringify({ kind: 'unsupported', text: 'Synthetic fallback' }),
      ],
    );
    const path = 'subjects/' + c.command.subject_id + '/history';
    const before = await c.f.client.get(c.actor, path);
    expect(before.status).toBe(200);
    const initial = MessageBoxHistoryResponse.parse(await before.json()).items.find(
      (item) => item.kind === 'message' && item.id === c.sent.message_id,
    );
    expect(initial).toMatchObject({
      sender,
      conversation_kind: 'group',
      content: { kind: 'unsupported' },
    });
    await c.receive({ outcome: 'accepted', failureReason: null, failureRetryable: false });
    const after = await c.f.client.get(c.actor, path);
    expect(after.status).toBe(200);
    const projected = MessageBoxHistoryResponse.parse(await after.json()).items.find(
      (item) => item.kind === 'message' && item.id === c.sent.message_id,
    );
    expect(projected).toEqual({ ...initial, status: 'accepted' });
  }, 30000);
}

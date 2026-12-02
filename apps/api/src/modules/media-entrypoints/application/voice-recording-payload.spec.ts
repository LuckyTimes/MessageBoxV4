import { describe, expect, it } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { OutgoingPayloadContext } from '#modules/messaging';
import {
  PreparedVoiceSource,
  VoiceRecordingPayload,
  type PreparedVoiceFacts,
} from './voice-recording-payload.js';
const scope: TransactionScope = {
  tenantId: 'tenant',
  operationId: 'controlled-port-test',
  locks: [],
};
const context: OutgoingPayloadContext = {
  tenantId: 'tenant',
  actorId: 'actor',
  subjectId: 'subject',
  accountId: 'account',
  conversationId: 'conversation',
  dialogGeneration: 2,
  accountGeneration: 3,
  provider: 'telegram',
};
class ControlledSource extends PreparedVoiceSource {
  item: PreparedVoiceFacts = {
    ...context,
    attachmentId: 'attachment',
    durationSeconds: 1,
    bytes: 10,
    cancelled: false,
  };
  calls = 0;
  override async limits() {
    await Promise.resolve();
    return { kind: 'known' as const, voice: true, documents: false, textCharacters: 0 };
  }
  override async read(actual: TransactionScope) {
    expect(actual).toBe(scope);
    this.calls++;
    await Promise.resolve();
    return this.item;
  }
}
describe('own060 adapter to PUBLIC outgoing participant, controlled source only', () => {
  it('returns current voice metadata and delegates current capabilities without sending', async () => {
    const source = new ControlledSource(),
      port = new VoiceRecordingPayload(source);
    expect(await port.limits(scope, context)).toMatchObject({ voice: true, documents: false });
    expect(await port.attachment(scope, context, 'attachment')).toMatchObject({
      kind: 'voice',
      durationSeconds: 1,
      bytes: 10,
    });
    expect(source.calls).toBe(1);
  });
  it('rechecks explicit cancellation on repeated use', async () => {
    const source = new ControlledSource(),
      port = new VoiceRecordingPayload(source);
    await port.attachment(scope, context, 'attachment');
    source.item = { ...source.item, cancelled: true };
    await expect(port.attachment(scope, context, 'attachment')).rejects.toMatchObject({
      reason: 'cancelled',
    });
    expect(source.calls).toBe(2);
  });
  it.each([
    'tenantId',
    'actorId',
    'subjectId',
    'accountId',
    'conversationId',
    'attachmentId',
  ] as const)('denies substituted %s', async (key) => {
    const source = new ControlledSource();
    source.item = { ...source.item, [key]: 'foreign' };
    await expect(
      new VoiceRecordingPayload(source).attachment(scope, context, 'attachment'),
    ).rejects.toMatchObject({ reason: 'unavailable' });
  });
  it.each(['dialogGeneration', 'accountGeneration'] as const)('denies stale %s', async (key) => {
    const source = new ControlledSource();
    source.item = { ...source.item, [key]: 100 };
    await expect(
      new VoiceRecordingPayload(source).attachment(scope, context, 'attachment'),
    ).rejects.toMatchObject({ reason: 'unavailable' });
  });
  it('checks the effective provider byte limit and duration from server facts', async () => {
    const source = new ControlledSource();
    source.item = { ...source.item, provider: 'whatsapp', bytes: 16777217 };
    await expect(
      new VoiceRecordingPayload(source).attachment(
        scope,
        { ...context, provider: 'whatsapp' },
        'attachment',
      ),
    ).rejects.toMatchObject({ reason: 'invalid' });
    source.item = { ...source.item, provider: 'telegram', bytes: 1, durationSeconds: 600.001 };
    await expect(
      new VoiceRecordingPayload(source).attachment(scope, context, 'attachment'),
    ).rejects.toMatchObject({ reason: 'invalid' });
  });
});

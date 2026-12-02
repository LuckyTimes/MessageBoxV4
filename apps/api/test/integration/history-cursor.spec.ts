import { describe, expect, it } from 'vitest';
import type { HistoryCursorContext } from '../../src/modules/messaging/application/history.js';
import {
  ExpiredHistoryCursorError,
  HistoryCursorUnavailableError,
  InvalidHistoryCursorError,
} from '../../src/modules/messaging/application/history.js';
import { EncryptedHistoryCursor } from '../../src/modules/messaging/infrastructure/history-cursor.js';
import { sealCursorCipher } from '../../src/modules/messaging/infrastructure/cursor-cipher.js';
import { historyOrderKey } from '../../src/modules/messaging/domain/history.js';

const material = Buffer.alloc(32, 38).toString('base64url');
const context: HistoryCursorContext = {
  tenantId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  actorUserId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  subjectId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  authenticationPurpose: 'local_cookie',
  accessRevision: 1,
  lifecycleRevision: 1,
  membershipRevision: '1',
  credentialRevision: '1',
  authRevision: '1',
  subjectVersion: 0,
  dialogGeneration: 0,
  messenger: null,
  includeCalls: false,
};
const orderKey = historyOrderKey({
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
  kind: 'message',
  occurredAt: '2026-11-09T12:00:00.123456+00:00',
  session: {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
    startedAt: '2026-11-09T11:00:00.654321+00:00',
  },
});
const state = { message: orderKey, event: orderKey, floor: orderKey };
const codec = new EncryptedHistoryCursor(material);

describe('history keyset cursor codec, not authorization', () => {
  it('round trips all three microsecond boundaries with a bounded opaque envelope', () => {
    const token = codec.encode(context, state);
    expect(codec.decode(context, token)).toEqual(state);
    expect(token.length).toBeLessThanOrEqual(4096);
    expect(token).not.toContain(context.tenantId);
    expect(token).not.toContain('123456');
  });
  it('uses a fresh nonce without changing decoded continuation', () => {
    const first = codec.encode(context, state);
    const second = codec.encode(context, state);
    expect(first).not.toBe(second);
    expect(codec.decode(context, first)).toEqual(codec.decode(context, second));
  });
  it.each([
    { tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
    { actorUserId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1' },
    { subjectId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2' },
    { accessRevision: 2 },
    { lifecycleRevision: 2 },
    { membershipRevision: '2' },
    { credentialRevision: '2' },
    { authRevision: '2' },
    { subjectVersion: 1 },
    { dialogGeneration: 1 },
    { messenger: 'telegram' },
    { includeCalls: true },
  ] satisfies readonly Partial<HistoryCursorContext>[])('resets changed context %j', (change) => {
    const token = codec.encode(context, state);
    expect(() => codec.decode({ ...context, ...change }, token)).toThrow(ExpiredHistoryCursorError);
  });
  it('rejects a changed ciphertext byte even when its encoding remains canonical', () => {
    const token = codec.encode(context, state);
    const parts = token.split('.');
    const ciphertext = Buffer.from(parts[3] ?? '', 'base64url');
    ciphertext[0] = (ciphertext[0] ?? 0) ^ 1;
    parts[3] = ciphertext.toString('base64url');
    expect(() => codec.decode(context, parts.join('.'))).toThrow(InvalidHistoryCursorError);
  });
  it('rejects a contacts cursor even if both services were accidentally given the same key', () => {
    const token = sealCursorCipher({
      key: Buffer.from(material, 'base64url'),
      version: 'lc1',
      purpose: 'contacts',
      plaintext: '{}',
    });
    expect(() => codec.decode(context, token)).toThrow(InvalidHistoryCursorError);
  });
  it('rejects key rotation without treating the old token as a fresh start', () => {
    const token = codec.encode(context, state);
    const rotated = new EncryptedHistoryCursor(Buffer.alloc(32, 39).toString('base64url'));
    expect(() => rotated.decode(context, token)).toThrow(InvalidHistoryCursorError);
  });
  it('fails closed if history key configuration is absent', () => {
    const unavailable = new EncryptedHistoryCursor(undefined);
    expect(() => unavailable.encode(context, state)).toThrow(HistoryCursorUnavailableError);
    expect(() => unavailable.decode(context, 'anything')).toThrow(HistoryCursorUnavailableError);
  });
  it('rejects authenticated JSON that is not the history payload schema', () => {
    const token = sealCursorCipher({
      key: Buffer.from(material, 'base64url'),
      version: 'hc1',
      purpose: 'history',
      plaintext: JSON.stringify({ version: 1, context: 'a'.repeat(64), state, extra: true }),
    });
    expect(() => codec.decode(context, token)).toThrow(InvalidHistoryCursorError);
  });
  it('rejects impossible calendar timestamps before issuing a cursor', () => {
    const invalidState = {
      ...state,
      message: [
        '2026-02-30T12:00:00.123456+00:00',
        orderKey[1],
        orderKey[2],
        orderKey[3],
        orderKey[4],
      ] as const,
    };
    expect(() => codec.encode(context, invalidState)).toThrow(InvalidHistoryCursorError);
  });
  it('rejects alternate base64 spellings and oversized envelopes', () => {
    const token = codec.encode(context, state);
    expect(() => codec.decode(context, token + '=')).toThrow(InvalidHistoryCursorError);
    expect(() => codec.decode(context, 'a'.repeat(4097))).toThrow(InvalidHistoryCursorError);
  });
  it('preserves the source cursor with exhausted message stream and event-only continuation', () => {
    const eventOnly = { message: null, event: orderKey, floor: null };
    expect(codec.decode(context, codec.encode(context, eventOnly))).toEqual(eventOnly);
  });
});

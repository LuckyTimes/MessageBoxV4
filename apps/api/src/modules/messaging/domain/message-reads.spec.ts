import { describe, expect, it } from 'vitest';
import {
  isTelegramReadPeer,
  isTelegramReadMessageId,
  projectProviderRead,
  selectAcceptedReadIds,
  MessageReadUnavailableError,
} from './message-reads.js';

const message = {
  tenantId: 'tenant-a',
  accountId: 'account-a',
  provider: 'telegram',
  conversationKind: 'direct',
  externalConversationId: '9223372036854775807',
  externalMessageId: '9223372036854775807:2147483647',
  direction: 'outbound',
};
const watermark = {
  tenantId: 'tenant-a',
  accountId: 'account-a',
  externalConversationId: '9223372036854775807',
  maxMessageId: 2147483647,
  observedAt: '2026-01-01T00:00:00Z',
};

describe('exact read batches', () => {
  it('retains request order and excludes accessible outside-active messages', () => {
    expect(
      selectAcceptedReadIds(
        ['b', 'a', 'old'],
        [
          { id: 'a', eligible: true },
          { id: 'old', eligible: false },
          { id: 'b', eligible: true },
        ],
      ),
    ).toEqual(['b', 'a']);
  });
  it('rejects a mixed inaccessible batch before producing accepted IDs', () => {
    expect(() =>
      selectAcceptedReadIds(['visible', 'hidden'], [{ id: 'visible', eligible: true }]),
    ).toThrow(MessageReadUnavailableError);
  });
  it('returns an empty accepted subset for accessible outside-active input', () => {
    expect(selectAcceptedReadIds(['old'], [{ id: 'old', eligible: false }])).toEqual([]);
  });
});

describe('native Telegram read projection', () => {
  it('preserves the exact signed64 peer and inclusive signed32 message upper bound', () => {
    expect(projectProviderRead(message, watermark)).toEqual({
      state: 'read',
      observedAt: watermark.observedAt,
    });
  });
  it.each(['0', '01', '-1', '9223372036854775808', '1e2', '123:1'])('rejects peer %s', (peer) => {
    expect(isTelegramReadPeer(peer)).toBe(false);
  });
  it.each([0, -1, 2147483648, 1.5, Number.NaN])('rejects message bound %s', (id) => {
    expect(isTelegramReadMessageId(id)).toBe(false);
  });
  it.each(['01', '0', '2147483648', '1x'])('rejects malformed message suffix %s', (suffix) => {
    expect(
      projectProviderRead(
        { ...message, externalMessageId: `9223372036854775807:${suffix}` },
        watermark,
      ),
    ).toBeNull();
  });
  it('does not project beyond the inclusive watermark', () => {
    expect(projectProviderRead(message, { ...watermark, maxMessageId: 2147483646 })).toBeNull();
  });
  it.each([
    { provider: 'whatsapp' },
    { provider: 'max' },
    { direction: 'inbound' },
    { conversationKind: 'group' },
    { conversationKind: 'channel' },
    { tenantId: 'tenant-b' },
    { accountId: 'account-b' },
    { externalConversationId: '123' },
    { externalMessageId: null },
  ])('requires matching provider and native scope %j', (change) => {
    expect(projectProviderRead({ ...message, ...change }, watermark)).toBeNull();
  });
  it('does not invent a receipt without provider evidence', () => {
    expect(projectProviderRead(message, null)).toBeNull();
  });
});

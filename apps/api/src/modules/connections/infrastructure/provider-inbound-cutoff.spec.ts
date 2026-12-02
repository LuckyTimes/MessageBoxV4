import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { InboundBatchView, InboxCommittedReadback } from '../domain/provider-inbound.js';
import {
  captureInboundOrigin,
  captureInboundPage,
  captureInboxReadback,
  fingerprint,
} from './provider-inbound-validation.js';
import { isBeforeCutoff } from './provider-inbound-cutoff.js';

function fixture(time = '2026-11-16T10:00:00.000000Z') {
  const origin = captureInboundOrigin({
    tenantId: '00000000-0000-4000-8000-000000000001',
    accountId: '00000000-0000-4000-8000-000000000002',
    provider: 'telegram',
    connectorId: 'controlled',
    companyId: 'controlled',
    nativeAccountId: 'opaque-native',
    profile: 'controlled',
    nativeIdentityFingerprint: 'a'.repeat(64),
    accountGeneration: 1,
    configVersion: 1,
    resourceRevision: 1,
    effectiveCutoff: '2026-11-16T10:00:00.000001Z',
  });
  const native = {
    next_cursor: 'opaque:90071992547409930001',
    has_more: false,
    items: [
      {
        schema_version: '1',
        event_id: 'opaque:event:0001',
        account_id: origin.nativeAccountId,
        occurred_at: time,
        kind: 'message' as const,
        payload: {
          external_conversation_id: 'opaque-chat',
          external_message_id: 'opaque-message',
          identity: {
            messenger: 'telegram',
            external_peer_id: 'opaque-peer',
            username: null,
            phone: null,
          },
          direction: 'inbound',
          source: 'history',
          occurred_at: time,
          text: null,
          unsupported_type: null,
          idempotency_key: null,
          documents: [
            {
              media_id: 'opaque-media',
              name: 'document',
              size: 0,
              mime_type: 'image/png',
              kind: 'image',
              state: 'pending',
            },
          ],
        },
      },
    ],
  };
  const event = native.items[0];
  if (event?.kind !== 'message') throw new Error('Missing controlled message');
  const page = captureInboundPage(
    {
      ...native,
      items: [{ ...event, occurred_at: time, payload: { ...event.payload, occurred_at: time } }],
    },
    origin,
  );
  const batch: InboundBatchView = {
    origin,
    actorId: 'controlled-readback-driver',
    claimId: randomUUID(),
    claimRevision: 1,
    leaseExpiresAt: '2099-01-01T00:00:00Z',
    requestedCursor: null,
    page,
    fingerprint: fingerprint(['controlled-batch', origin, page]),
  };
  const row = {
    eventId: event.event_id,
    envelopeFingerprint: fingerprint(page.items[0]),
    inboxId: randomUUID(),
    disposition: 'ignored_before_cutoff' as const,
    reason: 'event_before_account_cutoff' as const,
    origin,
    media: [] as const,
  };
  const rows: InboxCommittedReadback = {
    batchFingerprint: batch.fingerprint,
    checkpointId: randomUUID(),
    checkpointCursor: page.next_cursor,
    claimId: batch.claimId,
    claimRevision: 1,
    leaseExpiresAt: batch.leaseExpiresAt,
    rows: [row],
  };
  return { batch, row, rows };
}
it('C01 accepts an exact old-media tombstone with zero descriptors/jobs', () => {
  const { batch, rows } = fixture();
  expect(captureInboxReadback(rows, batch).rows[0]?.media).toEqual([]);
});
it.each(['2026-11-16T10:00:00.000001Z', '2026-11-16T10:00:00.000002Z'])(
  'C02 ignored disposition rejects cutoff equality/after %s',
  (time) => {
    const { batch, rows } = fixture(time);
    expect(() => captureInboxReadback(rows, batch)).toThrow();
  },
);
it('C03 compares sub-millisecond instants and equivalent timezone offsets exactly', () => {
  expect(isBeforeCutoff('2026-11-16T11:00:00.000000+01:00', '2026-11-16T10:00:00.000001Z')).toBe(
    true,
  );
  expect(isBeforeCutoff('2026-11-16T11:00:00.000001+01:00', '2026-11-16T10:00:00.000001Z')).toBe(
    false,
  );
});
it.each([
  { reason: 'caller_says_old' },
  { media: [{ mediaId: 'opaque-media', durableJobId: randomUUID() }] },
  { committed: true },
  { origin: {} },
])('C04 rejects false ignored reason/media/unknown fields/origin: %j', (change) => {
  const { batch, rows, row } = fixture();
  expect(() => captureInboxReadback({ ...rows, rows: [{ ...row, ...change }] }, batch)).toThrow();
});
it.each([
  { effectiveCutoff: '2026-11-16T10:00:01Z' },
  { accountGeneration: 2 },
  { accountId: '00000000-0000-4000-8000-000000000003' },
  { nativeAccountId: 'foreign' },
  { tenantId: '00000000-0000-4000-8000-000000000003' },
])('C05 rejects a source/cutoff mismatch: %j', (change) => {
  const { batch, rows, row } = fixture();
  expect(() =>
    captureInboxReadback(
      { ...rows, rows: [{ ...row, origin: { ...row.origin, ...change } }] },
      batch,
    ),
  ).toThrow();
});
it('C06 accepted media still requires exact durable media jobs at/after cutoff', () => {
  const { batch, rows, row } = fixture('2026-11-16T10:00:00.000001Z');
  const accepted = {
    eventId: row.eventId,
    envelopeFingerprint: row.envelopeFingerprint,
    inboxId: row.inboxId,
    disposition: 'persisted',
    media: [],
  };
  expect(() => captureInboxReadback({ ...rows, rows: [accepted] }, batch)).toThrow();
  expect(
    captureInboxReadback(
      {
        ...rows,
        rows: [{ ...accepted, media: [{ mediaId: 'opaque-media', durableJobId: randomUUID() }] }],
      },
      batch,
    ).rows[0]?.disposition,
  ).toBe('persisted');
});
it.each([
  { batchFingerprint: 'b'.repeat(64) },
  { checkpointCursor: 'opaque:foreign' },
  { claimId: randomUUID() },
  { claimRevision: 2 },
  { leaseExpiresAt: '2000-01-01T00:00:00Z' },
  { rows: [] },
])('C07 rejects wrong fresh checkpoint/claim/readback: %j', (change) => {
  const { batch, rows } = fixture();
  expect(() => captureInboxReadback({ ...rows, ...change }, batch)).toThrow();
});
it.each([{ eventId: 'foreign' }, { envelopeFingerprint: 'b'.repeat(64) }])(
  'C08 rejects wrong committed event identity/hash: %j',
  (change) => {
    const { batch, rows, row } = fixture();
    expect(() => captureInboxReadback({ ...rows, rows: [{ ...row, ...change }] }, batch)).toThrow();
  },
);
it('C09 unknown native schemas are rejected before any ignored disposition', () => {
  const { batch } = fixture();
  expect(() =>
    captureInboundPage(
      {
        ...batch.page,
        items: [{ ...batch.page.items[0], schema_version: 'unknown' }],
      },
      batch.origin,
    ),
  ).toThrow();
});

it.each([
  '2026-11-16T10:00:00.000000Z',
  '2026-11-16T10:00:00.000001Z',
  '2026-11-16T10:00:00.000002Z',
])('C10 old story media ignores only its actual occurrence before cutoff %s', (time) => {
  const { batch, rows, row } = fixture();
  const page = captureInboundPage(
    {
      ...batch.page,
      items: [
        {
          schema_version: '1',
          event_id: row.eventId,
          account_id: batch.origin.nativeAccountId,
          occurred_at: '2026-11-16T09:00:00Z',
          kind: 'contact_story',
          payload: {
            action: 'create',
            external_story_id: 'opaque-story',
            author: {
              messenger: 'whatsapp',
              external_peer_id: '100@s.whatsapp.net',
              username: null,
              phone: null,
            },
            occurred_at: time,
            published_at: time,
            expires_at: '2026-11-17T09:00:00Z',
            content: {
              kind: 'image',
              media: {
                media_id: 'opaque-story-media',
                name: 'story',
                size: 0,
                mime_type: 'image/png',
                kind: 'image',
                state: 'pending',
              },
            },
          },
        },
      ],
    },
    batch.origin,
  );
  const current = { ...batch, page, fingerprint: fingerprint(page) };
  const readback = {
    ...rows,
    batchFingerprint: current.fingerprint,
    rows: [{ ...row, envelopeFingerprint: fingerprint(page.items[0]) }],
  };
  if (time === '2026-11-16T10:00:00.000000Z') {
    expect(captureInboxReadback(readback, current).rows[0]?.media).toEqual([]);
  } else {
    expect(() => captureInboxReadback(readback, current)).toThrow();
  }
});
it('C11 an old envelope cannot hide a message content timestamp equal to cutoff', () => {
  const { batch, row, rows } = fixture('2026-11-16T10:00:00.000001Z');
  const event = batch.page.items[0];
  const page = captureInboundPage(
    {
      ...batch.page,
      items: [{ ...event, occurred_at: '2026-11-16T09:00:00Z' }],
    },
    batch.origin,
  );
  const current = { ...batch, page, fingerprint: fingerprint(page) };
  expect(() =>
    captureInboxReadback(
      {
        ...rows,
        batchFingerprint: current.fingerprint,
        rows: [{ ...row, envelopeFingerprint: fingerprint(page.items[0]) }],
      },
      current,
    ),
  ).toThrow();
});

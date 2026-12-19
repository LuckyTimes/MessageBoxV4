import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { cleanupInput, proveCreation } from './messagebox-history-cleanup.js';
import { metadataQuery, summarize } from './telegram-media-repair.js';
import { grantSchema, type CleanupGrant } from './maintenance-proof.js';

const peer = '-9007199254740993';
const media = peer + ':2147483647';
const query = { conversation_ids: [peer], media_ids: [media] };
const bytes = (value: unknown) => Buffer.from(JSON.stringify(value));
const raw = bytes(query);
const padded = (length: number) => Buffer.concat([raw, Buffer.alloc(length - raw.length, 32)]);
const peers = (length: number) => Array.from({ length }, (_, index) => String(index + 1));
const ids = (length: number) => peers(length).map((v) => peer + ':' + v);

it('defaults to preview with empty stdin and an empty object', () => {
  expect(cleanupInput(Buffer.alloc(0))).toEqual({ mode: 'dry_run' });
  expect(cleanupInput(bytes({}))).toEqual(cleanupInput(bytes({ mode: 'dry_run' })));
});
it.each([
  { mode: 'apply' },
  { apply: true },
  { mode: 'recover', version: 'x' },
  { maintenance: true },
  { path: '../x' },
  { tenantId: randomUUID() },
])('rejects unknown authority and unversioned commands %#', (value) => {
  expect(() => cleanupInput(bytes(value))).toThrow();
});
it('preserves signed identifiers and accepts exactly 8192 UTF-8 bytes', () => {
  expect(metadataQuery(padded(8192))).toEqual(query);
  expect(() => metadataQuery(padded(8193))).toThrow();
});
it('allows exactly twenty conversations and a hundred references', () => {
  const maximum = { conversation_ids: [peer, ...peers(19)], media_ids: ids(100) };
  expect(metadataQuery(bytes(maximum))).toEqual(maximum);
});
it.each([
  { conversation_ids: peers(21), media_ids: [] },
  { ...query, media_ids: ids(101) },
  { ...query, media_ids: ['1:1'] },
  { ...query, media_ids: [media, media] },
  { ...query, media_ids: [peer + ':2147483648'] },
  { ...query, conversation_ids: [peer, peer] },
  { conversation_ids: ['9223372036854775808'], media_ids: [] },
  { conversation_ids: [], media_ids: [] },
  { ...query, ownership: true },
])('denies malformed or excessive batches %#', (value) => {
  expect(() => metadataQuery(bytes(value))).toThrow();
});
it('returns only ordered metadata flags and rejects a substituted native response', () => {
  const entry = {
    media_id: media,
    found: true,
    kind: 'document',
    size: 128,
    mime_type: 'application/pdf',
  };
  const result = {
    conversations: [{ external_conversation_id: peer, kind: 'direct' }],
    media: [entry],
  };
  expect(summarize(query, result)).toEqual({
    conversations: 1,
    media: 1,
    found: 1,
    kinds: ['direct'],
    available: [true],
  });
  expect(() =>
    summarize(query, { ...result, media: [{ ...entry, media_id: peer + ':1' }] }),
  ).toThrow();
  expect(() => summarize(query, { ...result, body: 'private' })).toThrow();
});

const grant: CleanupGrant = {
  schema: 1,
  tenantId: randomUUID(),
  actorId: randomUUID(),
  accountId: randomUUID(),
  generation: 2,
  operationId: randomUUID(),
  provider: 'whatsapp',
  purpose: 'legacy.cleanup',
  subjectId: randomUUID(),
  creationEventId: randomUUID(),
  old: 1,
  preserved: 1,
  files: 1,
  firstConnectedAt: '2026-01-03T00:00:00.000000Z',
  cutoff: '2026-01-02T00:00:00.000000Z',
  basis: 'legacy_creation_floor',
  bindingHash: 'a'.repeat(64),
  instance: 'b'.repeat(64),
  expiresAt: '2026-12-30T00:00:00.000Z',
};
const event = {
  tenantId: grant.tenantId,
  accountId: grant.accountId,
  id: grant.creationEventId,
  occurredAt: grant.cutoff,
  operation: 'account_create',
  direction: 'system',
  outcome: 'success',
  level: 'info',
  code: null,
  httpStatus: null,
} as const;
it('binds the audit creation event at microsecond precision', () => {
  expect(grantSchema.parse(grant)).toEqual(grant);
  proveCreation(grant, [event]);
  expect(() => {
    proveCreation(grant, [event, event]);
  }).toThrow();
  expect(() => {
    proveCreation(grant, [{ ...event, occurredAt: '2026-01-02T00:00:00.000001Z' }]);
  }).toThrow();
  expect(() => {
    proveCreation(grant, [{ ...event, tenantId: randomUUID() }]);
  }).toThrow();
  expect(() => grantSchema.parse({ ...grant, basis: 'now' })).toThrow();
});

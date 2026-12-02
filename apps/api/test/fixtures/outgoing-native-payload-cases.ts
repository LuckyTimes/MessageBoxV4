import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { OutgoingCase, OutgoingCaseGetter } from './outgoing-native-case.js';
import type { OutgoingPayloadControl } from './outgoing-native-client.js';

const media = [
  { id: 'COMMAND-025', mode: 'production', attachment: true, status: 503 },
  { id: 'COMMAND-026', mode: 'unknown', attachment: false, status: 202, text: 'x'.repeat(65536) },
  { id: 'COMMAND-027', mode: 'error', attachment: false, status: 503 },
  { id: 'COMMAND-028', mode: 'unsupported', attachment: false, status: 422 },
  { id: 'COMMAND-029', mode: 'known', attachment: false, status: 422, maximum: 1 },
  { id: 'COMMAND-030', mode: 'document', attachment: true, status: 202, bytes: 50 * 1024 * 1024 },
  {
    id: 'COMMAND-031',
    mode: 'voice',
    attachment: true,
    status: 202,
    bytes: 20 * 1024 * 1024,
    seconds: 600,
  },
  {
    id: 'COMMAND-032',
    mode: 'document',
    attachment: true,
    status: 422,
    bytes: 50 * 1024 * 1024 + 1,
  },
  { id: 'COMMAND-033', mode: 'voice', attachment: true, status: 422, bytes: 20 * 1024 * 1024 + 1 },
  { id: 'COMMAND-034', mode: 'voice', attachment: true, status: 422, seconds: 601 },
  {
    id: 'COMMAND-035',
    mode: 'document',
    attachment: true,
    status: 422,
    bytes: 16 * 1024 * 1024 + 1,
    accountIndex: 1,
  },
  { id: 'COMMAND-036', mode: 'mismatch', attachment: true, status: 503, mismatch: 'tenantId' },
  { id: 'COMMAND-037', mode: 'mismatch', attachment: true, status: 503, mismatch: 'actorId' },
  { id: 'COMMAND-038', mode: 'mismatch', attachment: true, status: 503, mismatch: 'subjectId' },
  {
    id: 'COMMAND-039',
    mode: 'mismatch',
    attachment: true,
    status: 503,
    mismatch: 'dialogGeneration',
  },
  {
    id: 'COMMAND-062',
    mode: 'mismatch',
    attachment: true,
    status: 503,
    mismatch: 'accountGeneration',
  },
  { id: 'COMMAND-063', mode: 'final-error', attachment: false, status: 503 },
  { id: 'COMMAND-064', mode: 'drift', attachment: true, status: 503 },
] as const;
type MediaRow = (typeof media)[number];
function payloadControl(c: OutgoingCase, row: MediaRow): OutgoingPayloadControl {
  return {
    type: 'payload',
    subjectId: c.request.subject_id,
    mode: row.mode,
    ...('maximum' in row ? { maximum: row.maximum } : {}),
    ...('bytes' in row ? { bytes: row.bytes } : {}),
    ...('seconds' in row ? { seconds: row.seconds } : {}),
    ...('mismatch' in row ? { mismatch: row.mismatch } : {}),
  };
}
async function controlled(c: OutgoingCase, row: MediaRow): Promise<void> {
  if ('accountIndex' in row) await c.initialize(c.actor, row.accountIndex);
  c.command = {
    ...c.request,
    attachment_ids: row.attachment ? [randomUUID()] : [],
    ...('text' in row ? { text: row.text } : {}),
  };
  await c.f.client.control(payloadControl(c, row));
  const offset = c.f.client.events.length;
  const response = await c.send();
  if (row.status === 202) {
    await c.accepted(response);
    await c.added();
    expect(await c.stored()).toMatchObject({
      text: c.request.text,
      ...(c.request.attachment_ids.length === 0 ? { attachments: [] } : {}),
    });
    expect((await c.stored()).attachments).toHaveLength(c.request.attachment_ids.length);
  } else {
    await c.denied(response, row.status);
    await c.unchanged();
  }
  if (row.id === 'COMMAND-063' || row.id === 'COMMAND-064')
    expect(
      c.f.client.events
        .slice(offset)
        .filter((e) => e.type === 'payload' && e.stage === 'limits')
        .map((e) => e.count),
    ).toEqual([1, 2]);
}
async function proofReuse(
  c: OutgoingCase,
  mode: 'payload-closed' | 'payload-new-scope',
  other = false,
): Promise<void> {
  const actor = other ? c.f.principals.operator : c.actor,
    offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'proof',
    mode,
    cookie: actor.cookie,
    csrf: actor.csrf,
    tenantId: actor.tenantId,
    actorId: actor.actorId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  const events = c.f.client.events.slice(offset);
  expect(events.filter((e) => e.type === 'proof-reached')).toHaveLength(1);
  expect(events.filter((e) => e.type === 'proof-result')).toEqual([
    { type: 'proof-result', denied: true, code: 'DEPENDENCY_UNAVAILABLE' },
  ]);
  if (mode === 'payload-closed')
    expect(events.filter((e) => e.type === 'proof-closed')).toHaveLength(1);
  else
    expect(events.find((e) => e.type === 'proof-entered')).toMatchObject({
      actorId: actor.actorId,
      tenantId: actor.tenantId,
    });
  if (mode !== 'payload-closed')
    expect(Number.isSafeInteger(events.find((e) => e.type === 'proof-entered')?.pid)).toBe(true);
  await c.unchanged();
}
export function registerOutgoingPayloadCases(current: OutgoingCaseGetter): void {
  it.each(media)('$id controlled server metadata, no uploader/SDK claim', async (row) =>
    controlled(current(), row),
  );
  it('COMMAND-040 each account/conversation/attachment identity mismatch denies', async () => {
    const c = current();
    c.command = { ...c.request, attachment_ids: [randomUUID()] };
    const mismatches: NonNullable<OutgoingPayloadControl['mismatch']>[] = [
      'accountId',
      'conversationId',
      'attachmentId',
    ];
    for (const mismatch of mismatches) {
      await c.f.client.control({
        type: 'payload',
        mode: 'mismatch',
        subjectId: c.request.subject_id,
        mismatch,
      });
      await c.denied(await c.send(), 503);
      await c.unchanged();
    }
  });
  it('COMMAND-041 actual committed closed receipt fails in closed and reconnected scopes', async () => {
    const c = current();
    await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    await proofReuse(c, 'payload-closed');
    await proofReuse(c, 'payload-new-scope');
  });
  it('COMMAND-042 actual fresh different actor cannot reuse payload receipt', async () => {
    const c = current();
    await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    await proofReuse(c, 'payload-new-scope', true);
  });
}

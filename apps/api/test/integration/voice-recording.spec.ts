import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { associations } from '../fixtures/outgoing-attachment-observation.js';
import { voiceLedgerSuite } from '../fixtures/voice-recording-ledger.js';
import type { OutgoingCase } from '../fixtures/outgoing-native-case.js';
import { VoiceRecordingResponse } from '@app/contracts';
import {
  prepareVoice,
  voiceAction,
  voiceControl,
  voiceRow,
  voiceUrl,
} from '../fixtures/voice-atomic-client.js';

// Substitute only the controlled voice child for this ledger suite.
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    spawn: (
      file: string,
      args: readonly string[],
      options: import('node:child_process').SpawnOptions,
    ) =>
      actual.spawn(
        file,
        args.map((arg) =>
          arg.endsWith('/outgoing-native-child.mjs')
            ? new URL('../fixtures/voice-recording-child.mjs', import.meta.url).pathname
            : arg,
        ),
        options,
      ),
  };
});
vi.setConfig({ testTimeout: 20_000 });
const current = voiceLedgerSuite();
async function voice(c: OutgoingCase, seconds = 1, bytes = 100) {
  c.command = { ...c.request, text: null, attachment_ids: [randomUUID()] };
  await c.f.client.control({
    type: 'payload',
    mode: 'voice',
    subjectId: c.request.subject_id,
    bytes,
    seconds,
  });
}
it('060-HTTP01 preparation alone does not create a ledger effect', async () => {
  const c = current();
  await voice(c);
  await c.unchanged();
});
it('060-HTTP02 explicit voice send creates one atomic message intent attempt and outbox', async () => {
  const c = current();
  await voice(c);
  const accepted = await c.accepted(await c.send());
  expect(accepted.status).toBe('queued');
  await c.added();
  const bindings = await associations(c);
  expect(bindings).toHaveLength(1);
  expect(bindings[0]).toMatchObject({
    payload: {
      attachmentId: c.request.attachment_ids[0],
      messageId: accepted.message_id,
      kind: 'voice',
    },
  });
  const { payload } = z
    .object({ payload: z.object({ messageAttachmentId: z.uuid() }) })
    .parse(bindings[0]);
  expect(await c.stored()).toMatchObject({
    text: null,
    attachments: [payload.messageAttachmentId],
  });
});
async function concurrentVoice(c: OutgoingCase) {
  const responses = await Promise.all([c.send(), c.send()]);
  const winnerResponse = responses.find((response) => response.status === 202);
  if (!winnerResponse) throw new Error('Concurrent voice sends have no accepted winner');
  const winner = await c.accepted(winnerResponse);
  const other = responses.find((response) => response !== winnerResponse);
  if (!other) throw new Error('Missing second voice response');
  if (other.status === 202) expect(await c.accepted(other)).toEqual(winner);
  else expect((await c.denied(other, 409)).error.code).toBe('TRANSACTION_BUSY');
  await c.added();
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(winner);
  await c.unchanged();
}
it('060-HTTP03 concurrent Send has one winner; any bounded lock busy retries the same key', async () => {
  const c = current();
  await voice(c);
  await concurrentVoice(c);
});
it('060-HTTP04 lost-response replay uses the same key and original intent', async () => {
  const c = current();
  await voice(c);
  const a = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(a);
  await c.unchanged();
});
it('060-HTTP05 changed voice reference conflicts without an extra effect', async () => {
  const c = current();
  await voice(c);
  await c.accepted(await c.send());
  await c.baseline();
  await c.denied(await c.send({ ...c.request, attachment_ids: [randomUUID()] }), 409);
  await c.unchanged();
});
it('060-HTTP06 replay rechecks current ACL after membership revoke', async () => {
  const c = current();
  await voice(c);
  await c.accepted(await c.send());
  await c.baseline();
  await c.setting('membership-enabled', c.actor.actorId, false);
  await c.denied(await c.send(), 401);
  await c.unchanged();
});
it('060-HTTP07 foreign tenant cannot send through a known subject', async () => {
  const c = current();
  await voice(c);
  await c.denied(await c.track(c.f.send(c.f.principals.foreign, c.request)), 404);
  await c.unchanged();
});
it('060-HTTP08 selected-empty send policy denies a prepared voice', async () => {
  const c = current();
  await voice(c);
  await c.selected([]);
  // Current owning policy conceals the resource with404.
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it('060-HTTP09 generation changes invalidate voice send context', async () => {
  const c = current();
  await voice(c);
  await c.denied(
    await c.send({ ...c.request, dialog_generation: c.request.dialog_generation + 1 }),
    409,
  );
  await c.unchanged();
});
it('060-HTTP10 converter/source fault cannot create a message', async () => {
  const c = current();
  await voice(c);
  await c.f.client.control({ type: 'payload', mode: 'error', subjectId: c.request.subject_id });
  await c.denied(await c.send(), 503);
  await c.unchanged();
});
it('060-HTTP11 final payload revalidation fault rolls back all effects', async () => {
  const c = current();
  await voice(c);
  await c.f.client.control({
    type: 'payload',
    mode: 'final-error',
    subjectId: c.request.subject_id,
  });
  await c.denied(await c.send(), 503);
  await c.unchanged();
});
it('060-HTTP12 maximum duration is accepted only after explicit send', async () => {
  const c = current();
  await voice(c, 600);
  await c.unchanged();
  await c.accepted(await c.send());
  await c.added();
});
it('060-HTTP13 excessive duration rejects before persistence', async () => {
  const c = current();
  await voice(c, 600.001);
  await c.denied(await c.send(), 422);
  await c.unchanged();
});

async function cancel(c: OutgoingCase) {
  const response = await fetch(c.f.client.base + '/__mb4-060/cancel/' + c.request.subject_id, {
    method: 'POST',
    signal: AbortSignal.timeout(4000),
  });
  expect(response.status).toBe(204);
}
it('060-HTTP14 controlled server cancellation before send prevents ledger effects', async () => {
  const c = current();
  await voice(c);
  await cancel(c);
  await c.denied(await c.send(), 409);
  await c.unchanged();
});
it('060-HTTP15 controlled cancel after commit does not promise recall or a second send', async () => {
  const c = current();
  await voice(c);
  const accepted = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await cancel(c);
  expect(await c.accepted(await c.send())).toEqual(accepted);
  await c.unchanged();
});

async function voiceDenied(c: OutgoingCase, response: Response, status: number, code: string) {
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect((await c.denied(response, status)).error.code).toBe(code);
}
async function countPreparations(c: OutgoingCase, key: string) {
  const result = await c.f.state.admin.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM media.voice_preparations WHERE key=$1',
    [key],
  );
  return result.rows[0]?.count;
}

it('060-B1 mounted Prepare fails closed and a repeated key keeps one failed row', async () => {
  const c = current(),
    key = randomUUID();
  c.restores.push(() =>
    c.f.state.admin.query(
      'DELETE FROM media.voice_preparations WHERE tenant_id=$1 AND uploader_id=$2 AND key=$3',
      [c.actor.tenantId, c.actor.actorId, key],
    ),
  );
  await voiceDenied(c, await prepareVoice(c, key), 503, 'DEPENDENCY_UNAVAILABLE');
  const first = await voiceRow(c, key);
  expect(first).toMatchObject({
    state: 'failed',
    attempt: 1,
    uploadId: null,
    normalizedBytes: null,
  });
  await voiceDenied(c, await prepareVoice(c, key), 503, 'DEPENDENCY_UNAVAILABLE');
  expect(await voiceRow(c, key)).toMatchObject({
    id: first?.id,
    state: 'failed',
    attempt: 2,
    uploadId: null,
    normalizedBytes: null,
  });
  expect(await countPreparations(c, key)).toBe(1);
  const cancelled = await voiceAction(c, key, '/cancel');
  expect(cancelled.headers.get('cache-control')).toBe('no-store');
  expect(cancelled.status).toBe(200);
  expect(VoiceRecordingResponse.parse(await cancelled.json())).toMatchObject({
    id: first?.id,
    state: 'cancelled',
    upload_id: null,
  });
  await c.unchanged();
});

it('060-B1 mounted Prepare and Cancel conceal the recording from foreign sessions', async () => {
  const c = current(),
    key = randomUUID(),
    foreign = c.f.principals.foreign;
  const headers = { cookie: foreign.cookie, 'x-csrf-token': foreign.csrf };
  await voiceDenied(c, await prepareVoice(c, key, undefined, headers), 404, 'RESOURCE_UNAVAILABLE');
  const cancelled = await fetch(voiceUrl(c, '/cancel'), {
    method: 'POST',
    headers: c.f.client.headers(foreign),
    body: JSON.stringify({
      key,
      session_id: c.request.session_id,
      dialog_generation: c.request.dialog_generation,
      assignment_version: c.request.expected_assignment_version,
    }),
    signal: AbortSignal.timeout(20000),
  });
  await voiceDenied(c, cancelled, 404, 'RESOURCE_UNAVAILABLE');
  expect(await countPreparations(c, key)).toBe(0);
  await c.unchanged();
});

it('060-B1 mounted Prepare checks CSRF and rejects a non-recording MIME', async () => {
  const c = current(),
    key = randomUUID();
  const denied = await prepareVoice(c, key, undefined, { 'x-csrf-token': 'invalid' });
  await voiceDenied(c, denied, 403, 'ACCESS_DENIED');
  const form = new FormData();
  form.append('control', JSON.stringify(voiceControl(c, key)));
  form.append('file', new Blob(['%PDF-1.7'], { type: 'application/pdf' }), 'voice.pdf');
  const { cookie, csrf } = c.actor;
  const response = await fetch(voiceUrl(c), {
    method: 'POST',
    headers: { cookie, 'x-csrf-token': csrf, origin: 'https://user-policy.example.invalid' },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  await voiceDenied(c, response, 422, 'VALIDATION_FAILED');
  expect(await countPreparations(c, key)).toBe(0);
  await c.unchanged();
});

it.each([
  ['Telegram', 0, 20],
  ['WhatsApp', 1, 16],
] as const)(
  '060-B1 mounted Prepare rejects %s cap plus one byte before reservation',
  async (_, account, mib) => {
    const c = current(),
      key = randomUUID();
    if (account !== 0) await c.initialize(c.actor, account);
    const result = await prepareVoice(c, key, Buffer.alloc(mib * 1024 * 1024 + 1));
    await voiceDenied(c, result, 422, 'VALIDATION_FAILED');
    expect(await countPreparations(c, key)).toBe(0);
    await c.unchanged();
  },
);

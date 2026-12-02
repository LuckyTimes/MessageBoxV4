import { registerVoicePreparationBoundaries } from '../fixtures/voice-preparation-boundaries.js';
import { beforeEach, expect, it, vi } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import { voicePreparationSuite } from '../fixtures/voice-preparation-fixture.js';
import {
  mode,
  prepareVoice,
  prepared,
  voiceAction,
  voiceRow,
  voiceFile,
  voiceState,
  voiceRunRoot,
  syntheticVoiceInput,
  sentinel,
  sentinelHash,
} from '../fixtures/voice-preparation-client.js';
import { registerVoicePreparationFaults } from '../fixtures/voice-preparation-faults.js';
import type { OutgoingCase } from '../fixtures/outgoing-native-case.js';

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    spawn: (
      file: string,
      args: readonly string[],
      options: import('node:child_process').SpawnOptions,
    ) => {
      const own = args.some((arg) => arg.endsWith('/outgoing-native-child.mjs'));
      return actual.spawn(
        file,
        args.map((arg) =>
          arg.endsWith('/outgoing-native-child.mjs')
            ? new URL('../fixtures/voice-preparation-child.mjs', import.meta.url).pathname
            : arg,
        ),
        own
          ? { ...options, env: { ...options.env, MESSAGEBOX_MEDIA_STORAGE_ROOT: voiceRunRoot() } }
          : options,
      );
    },
  };
});
const current = voicePreparationSuite();
beforeEach(async () => {
  await mode(current(), 'ok');
});
it('060-P01 persists authoritative context input+normalized hashes and actual private058bytes without send', async () => {
  const c = current(),
    key = randomUUID();
  const result = await prepared(await prepareVoice(c, key));
  expect(result).toMatchObject({
    state: 'prepared',
    duration_ms: 1250,
    attempt: 1,
    input_sha256: createHash('sha256').update(syntheticVoiceInput).digest('hex'),
  });
  const row = await voiceRow(c, key);
  expect(row).toMatchObject({
    state: 'prepared',
    durationMs: 1250,
    uploadState: 'uploaded',
    inputBytes: syntheticVoiceInput.length,
  });
  expect(row?.inputSha256).not.toBe(row?.normalizedSha256);
  expect(row?.contextHash).toMatch(/^[a-f0-9]{64}$/u);
  expect(row?.authBindingHash).toMatch(/^[a-f0-9]{64}$/u);
  expect(await voiceFile(c, key)).toMatchObject({
    exists: true,
    private: true,
    sha256: result.normalized_sha256,
  });
  await c.unchanged();
});
it('060-P02 same-key replay reads durable metadata and file without another conversion or upload', async () => {
  const c = current(),
    key = randomUUID(),
    before = (await voiceState(c)).calls;
  const first = await prepared(await prepareVoice(c, key));
  expect(await prepared(await prepareVoice(c, key))).toEqual(first);
  expect((await voiceState(c)).calls - before).toBe(1);
  expect((await voiceRow(c, key))?.provenance).toHaveLength(1);
  await c.unchanged();
});
it('060-P03 same-key changed input bytes conflicts before normalization', async () => {
  const c = current(),
    key = randomUUID();
  await prepared(await prepareVoice(c, key));
  const calls = (await voiceState(c)).calls;
  expect(
    (await c.denied(await prepareVoice(c, key, Buffer.from('changed synthetic bytes')), 409)).error
      .code,
  ).toBe('IDEMPOTENCY_CONFLICT');
  expect((await voiceState(c)).calls).toBe(calls);
  await c.unchanged();
});
async function concurrent(c: OutgoingCase, key: string) {
  const responses = await Promise.all([prepareVoice(c, key), prepareVoice(c, key)]);
  const winner = responses.find((response) => response.status === 200);
  if (!winner) throw new Error('Concurrent preparation has no winner');
  const result = await prepared(winner),
    other = responses.find((response) => response !== winner);
  if (!other) throw new Error('Missing concurrent response');
  if (other.status === 200) expect(await prepared(other)).toEqual(result);
  else expect((await c.denied(other, 409)).error.code).toBe('TRANSACTION_BUSY');
  expect(await prepared(await prepareVoice(c, key))).toEqual(result);
}
it('060-P04 concurrent same-key preparation preserves one durable attempt and upload', async () => {
  const c = current(),
    key = randomUUID(),
    before = (await voiceState(c)).calls;
  await concurrent(c, key);
  expect((await voiceState(c)).calls - before).toBe(1);
  expect((await voiceRow(c, key))?.attempt).toBe(1);
  await c.unchanged();
});
it('060-P05 durable source validates actual private file and returns1250ms voice metadata', async () => {
  const c = current(),
    key = randomUUID();
  await prepared(await prepareVoice(c, key));
  const response = await voiceAction(c, key, '/payload');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    kind: 'voice',
    durationSeconds: 1.25,
    actorId: c.actor.actorId,
  });
  await c.unchanged();
});
it('060-P06 cancellation is durable terminal idempotent and cleans an uploaded unassociated file', async () => {
  const c = current(),
    key = randomUUID();
  await prepared(await prepareVoice(c, key));
  const cancelled = await prepared(await voiceAction(c, key, '/cancel'));
  expect(cancelled.state).toBe('cancelled');
  expect(await prepared(await voiceAction(c, key, '/cancel'))).toEqual(cancelled);
  expect(await voiceRow(c, key)).toMatchObject({ state: 'cancelled', uploadState: 'failed' });
  expect(await voiceFile(c, key)).toMatchObject({ exists: false });
  expect((await voiceRow(c, key))?.provenance).toHaveLength(2);
  await c.denied(await prepareVoice(c, key), 409);
  await c.denied(await voiceAction(c, key, '/payload'), 409);
  await c.unchanged();
});
it('060-P07 replay survives actual API child restart without rerunning normalization', async () => {
  const c = current(),
    key = randomUUID(),
    first = await prepared(await prepareVoice(c, key));
  await c.f.restart();
  expect(await prepared(await prepareVoice(c, key))).toEqual(first);
  expect((await voiceState(c)).calls).toBe(0);
  expect(await voiceFile(c, key)).toMatchObject({ exists: true, sha256: first.normalized_sha256 });
  await c.unchanged();
});
it('060-P08 current membership revoke rejects new preparation before storing bytes', async () => {
  const c = current(),
    key = randomUUID(),
    before = (await voiceState(c)).calls;
  await c.setting('membership-enabled', c.actor.actorId, false);
  await c.denied(await prepareVoice(c, key), 401);
  expect(await voiceRow(c, key)).toBeNull();
  expect((await voiceState(c)).calls).toBe(before);
  await c.unchanged();
});
it('060-P09 a foreign tenant cannot prepare against a known subject', async () => {
  const c = current(),
    key = randomUUID(),
    h = { ...c.f.client.headers(c.f.principals.foreign) };
  delete h['content-type'];
  await c.denied(await prepareVoice(c, key, syntheticVoiceInput, h), 404);
  expect(await voiceRow(c, key)).toBeNull();
  await c.unchanged();
});
it('060-P10 stale generation is rejected without a durable row', async () => {
  const c = current(),
    key = randomUUID();
  c.command = { ...c.request, dialog_generation: c.request.dialog_generation + 1 };
  await c.denied(await prepareVoice(c, key), 404);
  expect(await voiceRow(c, key)).toBeNull();
  await c.unchanged();
});
it('060-P11 validated credential-header context cannot change for the same key', async () => {
  const c = current(),
    key = randomUUID();
  await prepared(await prepareVoice(c, key));
  await c.denied(
    await prepareVoice(c, key, syntheticVoiceInput, {
      cookie: c.actor.cookie + '; mb4-fixture=changed',
    }),
    409,
  );
  expect((await voiceRow(c, key))?.attempt).toBe(1);
  await c.unchanged();
});
it('060-P12 cancel cleanup preserves unrelated task-owned private files', async () => {
  const c = current(),
    key = randomUUID(),
    before = await sentinel();
  await prepared(await prepareVoice(c, key));
  await prepared(await voiceAction(c, key, '/cancel'));
  expect(await sentinelHash()).toBe(before);
  await c.unchanged();
});
registerVoicePreparationFaults(current);

registerVoicePreparationBoundaries(current);

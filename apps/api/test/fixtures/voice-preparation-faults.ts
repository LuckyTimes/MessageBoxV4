import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { OutgoingCaseGetter } from './outgoing-native-case.js';
import {
  mode,
  prepareVoice,
  prepared,
  voiceAction,
  voiceRow,
  voiceFile,
  voiceState,
  sentinel,
  sentinelHash,
} from './voice-preparation-client.js';

export function registerVoicePreparationFaults(current: OutgoingCaseGetter): void {
  registerRetry(current);
  registerFinalize(current);
  registerRecovery(current);
}
function registerRetry(current: OutgoingCaseGetter): void {
  it('060-F01 normalization failure persists failed provenance without upload or send', async () => {
    const c = current(),
      key = randomUUID();
    await mode(c, 'normalizer-error');
    await c.denied(await prepareVoice(c, key), 422);
    expect(await voiceRow(c, key)).toMatchObject({
      state: 'failed',
      uploadId: null,
      normalizedSha256: null,
    });
    expect((await voiceRow(c, key))?.provenance).toMatchObject([{ state: 'failed', attempt: 1 }]);
    await c.unchanged();
  });
  it('060-F02 actual private write failure cleans058upload and retries same recording key with provenance', async () => {
    const c = current(),
      key = randomUUID(),
      unrelated = await sentinel();
    await mode(c, 'storage-fail');
    await c.denied(await prepareVoice(c, key), 503);
    const first = await voiceRow(c, key);
    expect(first).toMatchObject({ state: 'failed', uploadState: 'failed' });
    expect(await voiceFile(c, key)).toMatchObject({ exists: false });
    expect(await sentinelHash()).toBe(unrelated);
    await mode(c, 'ok');
    const retry = await prepared(await prepareVoice(c, key));
    expect(retry).toMatchObject({ id: first?.id, attempt: 2, state: 'prepared' });
    expect((await voiceRow(c, key))?.uploadKey).not.toBe(first?.uploadKey);
    expect((await voiceRow(c, key))?.provenance).toMatchObject([
      { attempt: 1, state: 'failed' },
      { attempt: 2, state: 'prepared' },
    ]);
    await c.unchanged();
  });
}
function registerFinalize(current: OutgoingCaseGetter): void {
  it('060-F03 finalization transaction fault rolls back both durable completion and usable upload', async () => {
    const c = current(),
      key = randomUUID();
    await mode(c, 'finalize-fault');
    await c.denied(await prepareVoice(c, key), 503);
    const row = await voiceRow(c, key);
    expect(row).toMatchObject({ state: 'failed', uploadState: 'failed' });
    expect(row?.provenance.some((event) => event.state === 'prepared')).toBe(false);
    expect(await voiceFile(c, key)).toMatchObject({ exists: false });
    await c.unchanged();
  });
  it('060-F04 response lost after preparation commit replays the same durable upload', async () => {
    const c = current(),
      key = randomUUID();
    await mode(c, 'drop-response');
    await expect(prepareVoice(c, key)).rejects.toThrow();
    const stored = await voiceRow(c, key);
    expect(stored?.state).toBe('prepared');
    await mode(c, 'ok');
    const replay = await prepared(await prepareVoice(c, key));
    expect(replay).toMatchObject({ id: stored?.id, upload_id: stored?.uploadId, attempt: 1 });
    await c.unchanged();
  });
}
function registerRecovery(current: OutgoingCaseGetter): void {
  it('060-F05 failed file removal preserves cleanup state for real maintenance recovery', async () => {
    const c = current(),
      key = randomUUID();
    await mode(c, 'cleanup-fail');
    await c.denied(await prepareVoice(c, key), 503);
    expect(await voiceRow(c, key)).toMatchObject({ state: 'failed', uploadState: 'cleanup' });
    expect(await voiceFile(c, key)).toMatchObject({ exists: true });
    await mode(c, 'ok');
    expect((await voiceAction(c, key, '/recover', true)).status).toBe(200);
    expect(await voiceFile(c, key)).toMatchObject({ exists: false });
    expect(await voiceRow(c, key)).toMatchObject({ state: 'failed', uploadState: 'failed' });
    await c.unchanged();
  });
  it('060-F06 actual worker exit after private write is abandoned and recovered before same-key retry', async () => {
    const c = current(),
      key = randomUUID();
    await mode(c, 'crash-after-write');
    await expect(prepareVoice(c, key)).rejects.toThrow();
    expect(await voiceRow(c, key)).toMatchObject({ state: 'preparing', uploadState: 'pending' });
    expect(await voiceFile(c, key)).toMatchObject({ exists: true });
    await expect(c.f.client.close()).rejects.toThrow('Policy child did not close cleanly');
    expect(c.f.client.exits.at(-1)).toMatchObject({ code: 86, signal: null, forced: false });
    await c.f.client.start(c.f.access.database.runtimeUrl);
    expect((await voiceAction(c, key, '/recover', true)).status).toBe(200);
    expect(await voiceFile(c, key)).toMatchObject({ exists: false });
    expect(await voiceRow(c, key)).toMatchObject({ state: 'failed', uploadState: 'failed' });
    expect((await prepared(await prepareVoice(c, key))).attempt).toBe(2);
    await c.unchanged();
  }, 30000);
  it('060-F07 controlled ACL revocation during normalizer wait cannot publish a late result', async () => {
    const c = current(),
      key = randomUUID();
    await mode(c, 'pause');
    const pending = prepareVoice(c, key);
    await vi.waitFor(
      async () => {
        expect((await voiceState(c)).paused).toBe(true);
      },
      { timeout: 4000 },
    );
    // Deliberate fixture DB fault bypasses normal revoke fences; tests fresh validation after await.
    await c.setting('membership-enabled', c.actor.actorId, false);
    await mode(c, 'release');
    await c.denied(await pending, 401);
    expect(await voiceRow(c, key)).toMatchObject({ state: 'preparing', uploadId: null });
    expect((await voiceAction(c, key, '/recover', true)).status).toBe(200);
    expect((await voiceRow(c, key))?.state).toBe('failed');
    await c.unchanged();
  }, 30000);
}

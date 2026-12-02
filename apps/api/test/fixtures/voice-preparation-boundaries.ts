import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import type { OutgoingCaseGetter } from './outgoing-native-case.js';
import {
  mode,
  prepareVoice,
  prepared,
  voiceAction,
  voiceRow,
  voiceState,
  voiceFile,
  syntheticVoiceInput,
} from './voice-preparation-client.js';

export function registerVoicePreparationBoundaries(current: OutgoingCaseGetter): void {
  registerRead(current);
  registerRlsAndSize(current);
  registerContext(current);
}
function registerRead(current: OutgoingCaseGetter): void {
  it('060-B01 normalized private-file corruption denies source read without another effect', async () => {
    const c = current(),
      key = randomUUID();
    await prepared(await prepareVoice(c, key));
    await corruptVoiceFile(c, key);
    await c.denied(await voiceAction(c, key, '/payload'), 503);
    await c.denied(await prepareVoice(c, key), 503);
    await c.unchanged();
  });
  it('060-B02 own-context source authorization is required in each fresh scope', async () => {
    const c = current(),
      key = randomUUID();
    await prepared(await prepareVoice(c, key));
    await c.denied(await voiceAction(c, key, '/unbound'), 503);
    await c.unchanged();
  });
  it('060-B03 current membership revoke closes a previously prepared private source', async () => {
    const c = current(),
      key = randomUUID();
    await prepared(await prepareVoice(c, key));
    await c.setting('membership-enabled', c.actor.actorId, false);
    await c.denied(await voiceAction(c, key, '/payload'), 401);
    await c.unchanged();
  });
}
function registerRlsAndSize(current: OutgoingCaseGetter): void {
  it('060-B04 runtime RLS hides stored voice rows from another tenant context', async () => {
    const c = current(),
      key = randomUUID(),
      result = await prepared(await prepareVoice(c, key));
    const client = new Client({ connectionString: c.f.access.database.runtimeUrl });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [
        c.f.principals.foreign.tenantId,
      ]);
      const rows = await client.query('SELECT id FROM media.voice_preparations WHERE id=$1', [
        result.id,
      ]);
      expect(rows.rows).toEqual([]);
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
    await c.unchanged();
  });
  it('060-B05 exact20MiB input is admitted and +1byte is rejected before normalization', async () => {
    const c = current(),
      good = randomUUID(),
      bad = randomUUID();
    const bytes = Buffer.alloc(20971520, 60);
    await prepared(await prepareVoice(c, good, bytes));
    const before = (await voiceState(c)).calls;
    await c.denied(await prepareVoice(c, bad, Buffer.concat([bytes, Buffer.from([60])])), 422);
    expect(await voiceRow(c, bad)).toBeNull();
    expect((await voiceState(c)).calls).toBe(before);
    await c.unchanged();
  }, 30000);
}
function registerContext(current: OutgoingCaseGetter): void {
  it('060-B06 actual WhatsApp account applies16MiB input before normalization', async () => {
    const c = current();
    await c.initialize(c.actor, 1);
    const key = randomUUID(),
      before = (await voiceState(c)).calls;
    await c.denied(await prepareVoice(c, key, Buffer.alloc(16777217, 60)), 422);
    expect(await voiceRow(c, key)).toBeNull();
    expect((await voiceState(c)).calls).toBe(before);
    await c.unchanged();
  }, 30000);
  it('060-B07 stable key cannot move prepared bytes to another authorized conversation', async () => {
    const c = current(),
      key = randomUUID();
    await prepared(await prepareVoice(c, key));
    const other = await c.f.command(c.actor);
    await c.f.state.moveRoute(c.actor.tenantId, other.conversation_id, c.request.subject_id);
    c.command = { ...c.request, conversation_id: other.conversation_id };
    await c.denied(await prepareVoice(c, key, syntheticVoiceInput), 409);
    expect((await voiceRow(c, key))?.attempt).toBe(1);
    await c.unchanged();
  });
  it('060-B08 cancellation file-cleanup failure preserves terminal state for maintenance', async () => {
    const c = current(),
      key = randomUUID();
    await prepared(await prepareVoice(c, key));
    await mode(c, 'cleanup-fail');
    await c.denied(await voiceAction(c, key, '/cancel'), 503);
    expect(await voiceRow(c, key)).toMatchObject({ state: 'cancelled', uploadState: 'cleanup' });
    expect(await voiceFile(c, key)).toMatchObject({ exists: true });
    await mode(c, 'ok');
    expect((await voiceAction(c, key, '/recover', true)).status).toBe(200);
    expect(await voiceFile(c, key)).toMatchObject({ exists: false });
    expect(await voiceRow(c, key)).toMatchObject({ state: 'cancelled', uploadState: 'failed' });
    await c.denied(await prepareVoice(c, key), 409);
    await c.unchanged();
  });
}
import { corruptVoiceFile } from './voice-preparation-client.js';

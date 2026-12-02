import { registerVoiceAtomicBoundaries } from '../fixtures/voice-atomic-boundaries.js';
import { beforeEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { voicePreparationSuite } from '../fixtures/voice-atomic-fixture.js';
import {
  mode,
  prepared,
  voiceAction,
  voiceRow,
  voiceFile,
  voiceRunRoot,
  voiceState,
  corruptVoiceFile,
} from '../fixtures/voice-atomic-client.js';
import { prepare, association, assertBound } from '../fixtures/voice-atomic-assertions.js';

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
            ? new URL('../fixtures/voice-atomic-child.mjs', import.meta.url).pathname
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

it('060-R301 actual060prepare+058privatebytes -> explicit040send atomically binds descriptor distinct from upload', async () => {
  const c = current(),
    v = await prepare(c);
  await c.unchanged();
  const result = await c.accepted(await c.send());
  await c.added();
  const bound = await assertBound(c, v.uploadId, result.message_id);
  expect(await voiceFile(c, v.key)).toMatchObject({
    exists: true,
    private: true,
    sha256: bound.sha256,
  });
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  expect((await association(c, v.uploadId)).count).toBe('1');
});
it('060-R302 current-authorized historical replay succeeds after own responsibility close', async () => {
  const c = current(),
    v = await prepare(c),
    result = await c.accepted(await c.send());
  await c.added();
  expect((await c.f.session(c.actor, c.request.subject_id, 'close')).status).toBe(200);
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R303 attached replay survives actual API process restart from durable facts', async () => {
  const c = current(),
    v = await prepare(c),
    result = await c.accepted(await c.send());
  await c.added();
  await c.f.restart();
  expect((await voiceState(c)).calls).toBe(0);
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R304 concurrent same-key explicit sends yield one effect and fresh same-key recovery', async () => {
  const c = current(),
    v = await prepare(c);
  const responses = await Promise.all([c.send(), c.send()]);
  const winner = responses.find((r) => r.status === 202);
  if (!winner) throw new Error('No accepting concurrent request');
  const result = await c.accepted(winner);
  for (const response of responses.filter((r) => r !== winner)) {
    if (response.status === 202) expect(await c.accepted(response)).toEqual(result);
    else expect((await c.denied(response, 409)).error.code).toBe('TRANSACTION_BUSY');
  }
  await c.added();
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R305 same command key changed payload conflicts without another association', async () => {
  const c = current(),
    v = await prepare(c),
    result = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await c.denied(await c.send({ ...c.request, text: 'changed' }), 409);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R306 a new command key cannot consume the already-bound upload again', async () => {
  const c = current(),
    v = await prepare(c),
    result = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await c.denied(await c.send({ ...c.request, idempotency_key: randomUUID() }), 503);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R307 cancel before effect creates neither intent nor usable file', async () => {
  const c = current(),
    v = await prepare(c);
  expect((await prepared(await voiceAction(c, v.key, '/cancel'))).state).toBe('cancelled');
  await c.denied(await c.send(), 409);
  await c.unchanged();
  expect(await voiceFile(c, v.key)).toMatchObject({ exists: false });
  expect((await association(c, v.uploadId)).count).toBe('0');
});
it('060-R308 cancel after accepted effect refuses deletion and preserves ledger outcome', async () => {
  const c = current(),
    v = await prepare(c),
    result = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await c.denied(await voiceAction(c, v.key, '/cancel'), 409);
  expect((await voiceRow(c, v.key))?.state).toBe('prepared');
  expect(await voiceFile(c, v.key)).toMatchObject({ exists: true });
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R309 injected failure after real058association rolls back descriptor,ledger and association then retries', async () => {
  const c = current(),
    v = await prepare(c);
  await mode(c, 'associate-fault');
  await c.denied(await c.send(), 503);
  await c.unchanged();
  expect(await association(c, v.uploadId)).toMatchObject({
    messageId: null,
    descriptor: null,
    count: '0',
  });
  await mode(c, 'ok');
  const result = await c.accepted(await c.send());
  await c.added();
  await assertBound(c, v.uploadId, result.message_id);
});
it.each([
  { id: '060-R310', action: 'fault', stage: 'before-commit', status: 409 },
  { id: '060-R311', action: 'disconnect', stage: 'before-commit', status: 409 },
] as const)('$id actual preCOMMIT fault has zero effects and retry binds once', async (row) => {
  const c = current(),
    v = await prepare(c);
  await c.f.client.control({
    type: 'arm',
    operation: 'send',
    action: row.action,
    stage: row.stage,
    tenantId: c.actor.tenantId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  await c.denied(await c.send(), row.status);
  await c.unchanged();
  expect(await association(c, v.uploadId)).toMatchObject({
    messageId: null,
    descriptor: null,
    count: '0',
  });
  const result = await c.accepted(await c.send());
  await c.added();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R312 actualCOMMIT socketdrop reconciles same key from independent DB connection', async () => {
  const c = current(),
    v = await prepare(c),
    offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    operation: 'send',
    action: 'drop',
    stage: 'committed',
    tenantId: c.actor.tenantId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  await expect(c.send()).rejects.toThrow();
  const drop = await c.f.client.wait('dropped', offset);
  const durable = await c.f.state.independentStored(c.scope, c.request.idempotency_key);
  expect(durable.pid).not.toBe(drop.pid);
  expect(c.f.client.events.slice(offset)).toContainEqual(
    expect.objectContaining({ type: 'commit', requestId: drop.requestId, pid: drop.pid }),
  );
  await c.added();
  await c.baseline();
  const result = await c.accepted(await c.send());
  expect(result.message_id).toBe(durable.stored.messageId);
  expect(result.intent_id).toBe(durable.stored.intentId);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R313 membership revoke denies accepted replay under fresh credentials', async () => {
  const c = current(),
    v = await prepare(c),
    result = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await c.setting('membership-enabled', c.actor.actorId, false);
  await c.denied(await c.send(), 401);
  await c.unchanged();
  await assertBound(c, v.uploadId, result.message_id);
});
it('060-R314 current private-byte corruption denies attached replay', async () => {
  const c = current(),
    v = await prepare(c);
  await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await corruptVoiceFile(c, v.key);
  await c.denied(await c.send(), 503);
  await c.unchanged();
});
it('060-R315 another actor cannot consume prepared upload', async () => {
  const c = current(),
    v = await prepare(c);
  const actor = c.actor;
  await c.initialize(c.f.principals.admin);
  c.command = { ...c.request, text: null, attachment_ids: [v.uploadId] };
  await c.denied(await c.send(), 503);
  await c.unchanged();
  c.actor = actor;
});
it('060-R316 prepared upload cannot switch to another authorized subject', async () => {
  const c = current(),
    v = await prepare(c);
  await c.initialize();
  c.command = { ...c.request, text: null, attachment_ids: [v.uploadId] };
  await c.denied(await c.send(), 503);
  await c.unchanged();
});
it('060-R317 missing current provider capability fails closed before association', async () => {
  const c = current(),
    v = await prepare(c);
  await mode(c, 'capability-unknown');
  await c.denied(await c.send(), 422);
  await c.unchanged();
  expect((await association(c, v.uploadId)).count).toBe('0');
});
it('060-R318 selected-empty current send policy invalidates new preparation consumption', async () => {
  const c = current(),
    v = await prepare(c);
  await c.selected([]);
  await c.denied(await c.send(), 404);
  await c.unchanged();
  expect((await association(c, v.uploadId)).count).toBe('0');
});
it('060-R319 postprepare account generation change denies initial attachment', async () => {
  const c = current(),
    v = await prepare(c);
  await c.f.access.database.admin.query(
    'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
    [c.actor.tenantId, c.request.account_id],
  );
  await c.denied(await c.send(), 503);
  await c.unchanged();
  expect((await association(c, v.uploadId)).count).toBe('0');
});
it('060-R320 initial private-byte corruption denies before any message effect', async () => {
  const c = current(),
    v = await prepare(c);
  await corruptVoiceFile(c, v.key);
  await c.denied(await c.send(), 503);
  await c.unchanged();
  expect((await association(c, v.uploadId)).count).toBe('0');
});

registerVoiceAtomicBoundaries(current);

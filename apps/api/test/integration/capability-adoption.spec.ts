import {
  DocumentClient,
  documentBytes as bytes,
} from '../fixtures/capability-adoption-document.js';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { WorkerFixture } from '../fixtures/capability-adoption-fixture.js';
vi.setConfig({ testTimeout: 30000 });
let fixture: WorkerFixture;
let document: DocumentClient;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
  document = new DocumentClient(fixture);
});
afterAll(async () => {
  await fixture.close();
});
it('DOC-001 genuine HTTP upload/enqueue captures original origin and atomically binds exact private bytes for047/044', async () => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  const accepted = await document.accept(actor, command);
  const linked = await document.binding(row.id);
  expect(linked.message_id).toBe(accepted.message_id);
  expect(linked.attachment_id).not.toBeNull();
  const stored = await fixture.outgoing.state.stored(
    { tenantId: actor.tenantId, actorId: actor.actorId, subjectId: command.subject_id },
    command.idempotency_key,
  );
  expect(stored.attachments).toEqual([linked.attachment_id]);
  const job = await fixture.committed(command, accepted.message_id, actor);
  const origin = z
    .object({ reference: z.string(), key: z.string() })
    .parse(
      (
        await fixture.outgoing.state.admin.query(
          'SELECT original_session_reference AS reference,original_command_key AS key FROM messaging.outgoing_outbox WHERE id=$1',
          [job.seed.outboxId],
        )
      ).rows[0],
    );
  expect(JSON.parse(origin.reference)).toMatchObject({
    tenantId: actor.tenantId,
    userId: actor.actorId,
    purpose: 'original_local_session',
  });
  expect(origin.key).toBe(command.idempotency_key);
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  expect(fixture.transport.mediaSends.at(-1)).toEqual({
    bytes: bytes.byteLength,
    sha256: row.sha256,
  });
  expect((await fixture.snapshot(job)).status).toBe('accepted');
  const count = fixture.transport.sends.length;
  expect((await document.send(actor, command)).status).toBe(202);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(fixture.transport.sends.length).toBe(count);
}, 40000);
it('DOC-002 changed caption with original key conflicts without rebinding', async () => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  await document.accept(actor, command);
  const before = await document.binding(row.id);
  expect((await document.send(actor, { ...command, text: 'changed' })).status).toBe(409);
  expect(await document.binding(row.id)).toEqual(before);
});
it.each(['associate-fault'])('DOC-003 %s rejects without association or outbox', async (fault) => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  const scope = {
    tenantId: actor.tenantId,
    actorId: actor.actorId,
    subjectId: command.subject_id,
  };
  const before = await fixture.outgoing.state.counts(scope);
  await document.mode(fault);
  try {
    expect((await document.send(actor, command)).status).toBeGreaterThanOrEqual(400);
  } finally {
    await document.mode('ok');
  }
  expect(await fixture.outgoing.state.counts(scope)).toEqual(before);
  expect(await document.binding(row.id)).toMatchObject({
    message_id: null,
    attachment_id: null,
    state: 'uploaded',
  });
  expect((await document.send(actor, command)).status).toBe(202);
});
it.each(['message', 'attempt', 'outbox', 'command', 'change-intent', 'before-commit'] as const)(
  'DOC-004 actual transaction failure at %s preserves unattached upload',
  async (stage) => {
    const { command, row } = await document.prepared();
    const actor = fixture.outgoing.principals.sender;
    const scope = {
      tenantId: actor.tenantId,
      actorId: actor.actorId,
      subjectId: command.subject_id,
    };
    const before = await fixture.outgoing.state.counts(scope);
    await fixture.outgoing.client.control({
      type: 'arm',
      tenantId: actor.tenantId,
      subjectId: command.subject_id,
      accountId: command.account_id,
      operation: 'send',
      action: 'fault',
      stage,
    });
    const denied = await document.send(actor, command);
    await fixture.outgoing.client.control({ type: 'reset' });
    expect(denied.status).toBe(stage === 'before-commit' ? 409 : 503);
    if (stage === 'before-commit')
      expect(await denied.json()).toMatchObject({ error: { code: 'COMMAND_OUTCOME_UNKNOWN' } });
    expect(await fixture.outgoing.state.counts(scope)).toEqual(before);
    expect(await document.binding(row.id)).toMatchObject({ message_id: null, attachment_id: null });
  },
);
it('DOC-009 installed voice producer retains genuine atomic byte path', async () => {
  const prepared = await fixture.voiceJob();
  expect(await fixture.execute(prepared.job)).toEqual({ ok: true, result: 'settled' });
  expect(fixture.transport.mediaSends.at(-1)).toEqual({
    bytes: prepared.bytes,
    sha256: prepared.sha256,
  });
}, 40000);

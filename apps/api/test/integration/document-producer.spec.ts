import { DocumentClient, documentBytes as bytes } from '../fixtures/document-producer-fixture.js';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { WorkerFixture } from '../fixtures/document-worker-fixture.js';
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
it.each(['associate-fault', 'capability-unknown'])(
  'DOC-003 %s rejects without association or outbox',
  async (fault) => {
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
  },
);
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
    expect(denied.status).toBe(stage === 'before-commit' ? 409 : 503);
    if (stage === 'before-commit')
      expect(await denied.json()).toMatchObject({ error: { code: 'COMMAND_OUTCOME_UNKNOWN' } });
    expect(await fixture.outgoing.state.counts(scope)).toEqual(before);
    expect(await document.binding(row.id)).toMatchObject({ message_id: null, attachment_id: null });
  },
);
it.each(['uploader', 'generation', 'session', 'state'] as const)(
  'DOC-005 wrong stored %s cannot grant upload authority',
  async (field) => {
    const { command, row } = await document.prepared();
    const sql = {
      uploader: 'UPDATE media.attachment_uploads SET uploader_id=$2 WHERE id=$1',
      generation: 'UPDATE media.attachment_uploads SET generation=generation+1 WHERE id=$1',
      session: 'UPDATE media.attachment_uploads SET session_id=$2 WHERE id=$1',
      state: "UPDATE media.attachment_uploads SET state='cleanup' WHERE id=$1",
    };
    const params =
      field === 'uploader'
        ? [row.id, fixture.outgoing.principals.admin.actorId]
        : field === 'session'
          ? [row.id, randomUUID()]
          : [row.id];
    await fixture.outgoing.state.admin.query(sql[field], params);
    expect(
      (await document.send(fixture.outgoing.principals.sender, command)).status,
    ).toBeGreaterThanOrEqual(400);
    expect((await document.binding(row.id)).message_id).toBeNull();
  },
);
it('DOC-006 another dialog ticket and foreign tenant/actor cannot borrow this document', async () => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  const other = await fixture.outgoing.command(actor, 1);
  expect(
    (await document.send(actor, { ...other, attachment_ids: [row.id] })).status,
  ).toBeGreaterThanOrEqual(400);
  expect(
    (await document.send(fixture.outgoing.principals.operator, command)).status,
  ).toBeGreaterThanOrEqual(400);
  expect(
    (await document.send(fixture.outgoing.principals.foreign, command)).status,
  ).toBeGreaterThanOrEqual(400);
  expect((await document.binding(row.id)).message_id).toBeNull();
});
it.each(['mime', 'empty', 'oversize'] as const)(
  'DOC-007 invalid %s upload never enqueues',
  async (kind) => {
    const actor = fixture.outgoing.principals.sender;
    const command = await fixture.outgoing.command(actor, 1);
    const response = await document.upload(
      command,
      kind === 'empty'
        ? Buffer.alloc(0)
        : kind === 'oversize'
          ? Buffer.alloc(52428801, 65)
          : Buffer.from('not a PDF'),
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(
      (
        await fixture.outgoing.state.counts({
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          subjectId: command.subject_id,
        })
      )['outgoing_outbox'],
    ).toBe('0');
  },
  40000,
);
it('DOC-008 selected-empty forbids otherwise genuine upload', async () => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  expect(
    (
      await fixture.outgoing.policy(
        fixture.outgoing.principals.admin,
        actor.actorId,
        'send-policy',
        { policy: { mode: 'selected', accountIds: [] } },
      )
    ).status,
  ).toBe(200);
  try {
    expect((await document.send(actor, command)).status).toBeGreaterThanOrEqual(400);
  } finally {
    await fixture.outgoing.policy(fixture.outgoing.principals.admin, actor.actorId, 'send-policy', {
      policy: { mode: 'inherit' },
    });
  }
  expect((await document.binding(row.id)).message_id).toBeNull();
});
it('DOC-009 installed voice producer retains genuine atomic byte path', async () => {
  const prepared = await fixture.voiceJob();
  expect(await fixture.execute(prepared.job)).toEqual({ ok: true, result: 'settled' });
  expect(fixture.transport.mediaSends.at(-1)).toEqual({
    bytes: prepared.bytes,
    sha256: prepared.sha256,
  });
}, 40000);

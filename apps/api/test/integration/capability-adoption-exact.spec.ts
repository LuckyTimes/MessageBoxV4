import { DocumentClient } from '../fixtures/capability-adoption-document.js';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AttachmentUploadResponse } from '@app/contracts';
import { createHash, randomUUID } from 'node:crypto';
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
async function capabilityState() {
  const response = await fetch(fixture.outgoing.client.base + '/__caps/state');
  return z
    .object({ observations: z.number(), paused: z.boolean(), maxSqlAtObservation: z.number() })
    .parse(await response.json());
}
it('CAP exact Unicode key, literal caption, actual50MiB bytes and idempotent replay survive production composition', async () => {
  const actor = fixture.outgoing.principals.sender,
    command = await fixture.outgoing.command(actor, 0);
  const external = '-1009007199254740993123456789';
  await fixture.outgoing.state.admin.query(
    "UPDATE messaging.conversations SET external_id=$3,identity=jsonb_set(identity,'{external_peer_id}',to_jsonb($3::text)) WHERE tenant_id=$1 AND id=$2",
    [actor.tenantId, command.conversation_id, external],
  );
  const bytes = Buffer.alloc(52428800, 65);
  bytes.set(Buffer.from('%PDF-1.7\n'));
  const uploaded = await document.upload(command, bytes);
  expect(uploaded.status).toBe(200);
  const row = AttachmentUploadResponse.parse(await uploaded.json());
  const staged = {
    ...command,
    idempotency_key: 'Ключ-🗝️-é-' + randomUUID(),
    text: 'literal\r\n📎 é',
    attachment_ids: [row.id],
  };
  const accepted = await document.accept(actor, staged);
  const job = await fixture.committed(staged, accepted.message_id, actor);
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  expect(fixture.transport.mediaSends.at(-1)).toEqual({
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  expect(
    z.object({ externalPeerId: z.string() }).parse(fixture.transport.sends.at(-1)?.nativeTarget)
      .externalPeerId,
  ).toBe(external);
  expect((await document.accept(actor, staged)).message_id).toBe(accepted.message_id);
}, 60000);
it('CAP text enqueue keeps its existing fallback without capability I/O', async () => {
  const actor = fixture.outgoing.principals.sender,
    command = await fixture.outgoing.command(actor);
  const before = (await capabilityState()).observations;
  await fixture.outgoing.accept(actor, command);
  expect((await capabilityState()).observations).toBe(before);
});

it('CAP concurrent identical HTTP keys create one atomic document association', async () => {
  const { command, row } = await document.prepared(),
    actor = fixture.outgoing.principals.sender;
  const responses = await Promise.all([
    document.send(actor, command),
    document.send(actor, command),
  ]);
  expect(responses.map((response) => response.status)).toContain(202);
  for (const response of responses) {
    expect([202, 409]).toContain(response.status);
    if (response.status === 409)
      expect(await response.json()).toMatchObject({ error: { code: 'TRANSACTION_BUSY' } });
  }
  const accepted = await document.accept(actor, command);
  expect((await document.binding(row.id)).message_id).toBe(accepted.message_id);
  expect(
    (
      await fixture.outgoing.state.counts({
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        subjectId: command.subject_id,
      })
    )['outgoing_outbox'],
  ).toBe('1');
  expect((await document.binding(row.id)).message_id).not.toBeNull();
});
it('CAP lost response after real COMMIT replays exact intent without another association', async () => {
  const { command, row } = await document.prepared(),
    actor = fixture.outgoing.principals.sender;
  await fixture.outgoing.client.control({
    type: 'arm',
    tenantId: actor.tenantId,
    subjectId: command.subject_id,
    accountId: command.account_id,
    operation: 'send',
    action: 'drop',
    stage: 'committed',
  });
  await expect(document.send(actor, command)).rejects.toThrow();
  await fixture.outgoing.client.control({ type: 'reset' });
  const linked = await document.binding(row.id);
  expect(linked.message_id).not.toBeNull();
  expect((await document.accept(actor, command)).message_id).toBe(linked.message_id);
});

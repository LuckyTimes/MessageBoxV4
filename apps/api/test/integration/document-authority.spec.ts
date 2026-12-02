import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import { AttachmentUploadResponse, type MessageBoxOutgoingCommandRequest } from '@app/contracts';
import { WorkerFixture } from '../fixtures/document-worker-fixture.js';
import { DocumentClient } from '../fixtures/document-producer-fixture.js';
vi.setConfig({ testTimeout: 40000 });
let fixture: WorkerFixture;
let document: DocumentClient;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
  document = new DocumentClient(fixture);
});
afterAll(async () => {
  await fixture.close();
});
async function probe(command: MessageBoxOutgoingCommandRequest, mode: string) {
  return fetch(fixture.outgoing.client.base + '/__doc/probe', {
    method: 'POST',
    headers: fixture.outgoing.client.headers(fixture.outgoing.principals.sender),
    body: JSON.stringify({ command, mode }),
    signal: AbortSignal.timeout(15000),
  });
}
it('DOC-AUTHORITY genuine same-scope upload source reads actual stored identity without enqueue', async () => {
  const { command, row } = await document.prepared();
  const response = await probe(command, 'genuine');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    attachmentId: row.id,
    sha256: row.sha256,
    kind: 'document',
  });
  expect((await document.binding(row.id)).message_id).toBeNull();
});
it.each(['missing', 'proof-copy', 'scope-copy', 'closed', 'voice-source'])(
  'DOC-AUTHORITY %s does not authorize a document through forged or voice authority',
  async (mode) => {
    const { command, row } = await document.prepared();
    const response = await probe(command, mode);
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect((await document.binding(row.id)).message_id).toBeNull();
  },
);
it.each(['pending', 'cleanup', 'failed', 'purged'] as const)(
  'DOC-STATE %s never grants document initiation',
  async (state) => {
    const { command, row } = await document.prepared();
    await fixture.outgoing.state.admin.query(
      'UPDATE media.attachment_uploads SET state=$2 WHERE id=$1',
      [row.id, state],
    );
    expect(
      (await document.send(fixture.outgoing.principals.sender, command)).status,
    ).toBeGreaterThanOrEqual(400);
    expect((await document.binding(row.id)).message_id).toBeNull();
  },
);
it('DOC-ROUTE foreign selected account and unvalidated browser locator cannot enqueue', async () => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  expect(
    (
      await document.send(actor, {
        ...command,
        account_id: fixture.outgoing.principals.foreign.accountIds[0] ?? randomUUID(),
      })
    ).status,
  ).toBeGreaterThanOrEqual(400);
  expect(
    (
      await document.send(actor, {
        ...command,
        attachment_ids: ['https://example.invalid/document.pdf'],
      })
    ).status,
  ).toBe(400);
  expect((await document.binding(row.id)).message_id).toBeNull();
});
it('DOC-LIMIT actual50MiB stored document preserves exact hash through HTTP040/047/044 controlled egress', async () => {
  const actor = fixture.outgoing.principals.sender;
  const command = await fixture.outgoing.command(actor, 0);
  const bytes = Buffer.alloc(52428800, 65);
  bytes.set(Buffer.from('%PDF-1.7\n'));
  const uploaded = await document.upload(command, bytes);
  expect(uploaded.status).toBe(200);
  const row = AttachmentUploadResponse.parse(await uploaded.json());
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  expect(row.sha256).toBe(sha256);
  const staged = { ...command, text: null, attachment_ids: [row.id] };
  const accepted = await document.accept(actor, staged);
  const job = await fixture.committed(staged, accepted.message_id, actor);
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  expect((await fixture.snapshot(job)).status).toBe('accepted');
  expect(fixture.transport.mediaSends.at(-1)).toEqual({ bytes: bytes.byteLength, sha256 });
}, 60000);
it('DOC-REUSE same upload cannot be consumed by a second command graph', async () => {
  const { command, row } = await document.prepared(),
    actor = fixture.outgoing.principals.sender;
  const accepted = await document.accept(actor, command);
  expect(
    (await document.send(actor, { ...command, idempotency_key: randomUUID() })).status,
  ).toBeGreaterThanOrEqual(400);
  expect((await document.binding(row.id)).message_id).toBe(accepted.message_id);
});

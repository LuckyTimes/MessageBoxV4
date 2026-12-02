import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { AttachmentUploadResponse } from '@app/contracts';
import { WorkerFixture, workerOutput } from '../fixtures/document-worker-fixture.js';
import { DocumentClient } from '../fixtures/document-producer-fixture.js';
import { outgoingCanonicalRequest } from '../../src/modules/messaging/domain/outgoing-command.js';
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
it('DOC-EXACT literal key/caption/fingerprint and signed oversized external peer remain exact strings', async () => {
  const actor = fixture.outgoing.principals.sender;
  const base = await fixture.outgoing.command(actor, 0);
  const external = '-1009007199254740993123456789';
  await fixture.outgoing.state.admin.query(
    "UPDATE messaging.conversations SET external_id=$3,identity=jsonb_set(identity,'{external_peer_id}',to_jsonb($3::text)) WHERE tenant_id=$1 AND id=$2",
    [actor.tenantId, base.conversation_id, external],
  );
  const key = ' mb4-058 e\u0301\r\n' + base.idempotency_key + ' ';
  const text = 'literal\r\ncaption e\u0301 / +';
  const uploaded = AttachmentUploadResponse.parse(await (await document.upload(base)).json());
  const command = { ...base, idempotency_key: key, text, attachment_ids: [uploaded.id] };
  const accepted = await document.accept(actor, command);
  const hash = createHash('sha256')
    .update(
      outgoingCanonicalRequest(
        {
          tenantId: actor.tenantId,
          actorUserId: actor.actorId,
        },
        {
          subjectId: command.subject_id,
          accountId: command.account_id,
          conversationId: command.conversation_id,
          sessionId: command.session_id,
          expectedVersion: command.expected_version,
          expectedAssignmentVersion: command.expected_assignment_version,
          dialogGeneration: command.dialog_generation,
          idempotencyKey: key,
          text,
          attachmentIds: command.attachment_ids,
          consent: null,
        },
      ),
    )
    .digest('hex');
  const ledger = z
    .object({ request_hash: z.string(), client_key: z.string() })
    .parse(
      (
        await fixture.outgoing.state.admin.query(
          'SELECT request_hash,client_key FROM messaging.dialog_commands WHERE tenant_id=$1 AND actor_user_id=$2 AND client_key=$3',
          [actor.tenantId, actor.actorId, key],
        )
      ).rows[0],
    );
  expect(ledger).toEqual({ request_hash: hash, client_key: key });
  const job = await fixture.committed(command, accepted.message_id, actor);
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  const target = z
    .object({ externalPeerId: z.string() })
    .parse(fixture.transport.sends.at(-1)?.nativeTarget);
  expect(target.externalPeerId).toBe(external);
  expect((await document.accept(actor, command)).message_id).toBe(accepted.message_id);
});
it('DOC-EXACT concurrent identical HTTP commands retain one attachment/message/outbox graph', async () => {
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
  const replay = await document.accept(actor, command);
  expect((await document.binding(row.id)).message_id).toBe(replay.message_id);
  expect(
    (
      await fixture.outgoing.state.counts({
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        subjectId: command.subject_id,
      })
    )['outgoing_outbox'],
  ).toBe('1');
});
it('DOC-BYTES actual private-file corruption cannot borrow unchanged upload metadata to enqueue', async () => {
  const { command, row } = await document.prepared(),
    actor = fixture.outgoing.principals.sender;
  const metadata = z
    .object({ storage_key: z.string() })
    .parse(
      (
        await fixture.outgoing.state.admin.query(
          'SELECT storage_key FROM media.attachment_uploads WHERE id=$1',
          [row.id],
        )
      ).rows[0],
    );
  const path = new URL(
    'media-storage/' +
      actor.tenantId +
      '/' +
      createHash('sha256').update(metadata.storage_key).digest('hex'),
    workerOutput,
  );
  const original = await readFile(path),
    corrupt = Buffer.from(original);
  corrupt[0] = 0;
  await writeFile(path, corrupt);
  try {
    expect((await document.send(actor, command)).status).toBe(503);
    expect((await document.binding(row.id)).message_id).toBeNull();
  } finally {
    await writeFile(path, original);
  }
});

import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { WorkerFixture, type WorkerJob } from '../fixtures/document-worker-fixture.js';
import { DocumentClient } from '../fixtures/document-producer-fixture.js';
vi.setConfig({ testTimeout: 30000 });
let fixture: WorkerFixture;
let document: DocumentClient;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
  document = new DocumentClient(fixture);
});
afterAll(async () => {
  fixture.transport.release();
  await fixture.close();
});
async function job() {
  const prepared = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
  const accepted = await document.accept(actor, prepared.command);
  return fixture.committed(prepared.command, accepted.message_id, actor);
}
async function blocked(from: number) {
  for (let i = 0; i < 40; i++) {
    if (
      fixture.outgoing.client.events
        .slice(from)
        .some((e) => e.type === 'attempt' && e.acquired === false)
    )
      return;
    await delay(10);
  }
  throw new Error('No observed incompatible advisory lock');
}
function mutation(item: WorkerJob, action: 'takeover' | 'close') {
  const actor =
    action === 'takeover'
      ? fixture.outgoing.principals.operator
      : fixture.outgoing.principals.sender;
  return fixture.outgoing.client.post(
    actor,
    'subjects/' + item.seed.subjectId + '/session-commands',
    {
      action,
      idempotency_key: randomUUID(),
      expected_version: item.command.expected_version,
      expected_assignment_version: item.command.expected_assignment_version,
      dialog_generation: item.command.dialog_generation,
      session_id: item.command.session_id,
    },
  );
}
it.each(['takeover', 'close'] as const)(
  'DOC-RACE mutation %s wins before document dispatch, with zero POST',
  async (action) => {
    const item = await job(),
      count = fixture.transport.sends.length;
    const from = fixture.outgoing.client.events.length;
    await fixture.outgoing.client.control({
      type: 'arm',
      tenantId: item.seed.tenantId,
      subjectId: item.seed.subjectId,
      accountId: item.seed.accountId,
      operation: 'session',
      action: 'pause',
      stage: 'authorized',
    });
    const change = mutation(item, action);
    await fixture.outgoing.client.wait('paused', from);
    const work = fixture.execute(item);
    try {
      await blocked(from);
    } finally {
      await fixture.outgoing.client.control({ type: 'release' });
    }
    expect((await change).status).toBe(200);
    expect((await work).ok).toBe(false);
    expect(fixture.transport.sends.length).toBe(count);
  },
);
it.each(['takeover', 'close'] as const)(
  'DOC-RACE actual document dispatch holds live fence before %s',
  async (action) => {
    const item = await job(),
      before = await fixture.snapshot(item);
    const entered = fixture.transport.holdSend(),
      work = fixture.execute(item);
    await entered;
    const from = fixture.outgoing.client.events.length,
      change = mutation(item, action);
    try {
      await blocked(from);
    } finally {
      fixture.transport.release();
    }
    expect(await work).toEqual({ ok: true, result: 'settled' });
    expect((await change).status).toBe(200);
    const after = await fixture.snapshot(item);
    expect(after.status).toBe('accepted');
    expect(after.author).toEqual(before.author);
    expect(after.session).toBe(before.session);
  },
);
it('DOC-RECOVERY accepted private bytes with lost remote answer reconcile original key without resending', async () => {
  const item = await job(),
    count = fixture.transport.sends.length;
  fixture.transport.mode = 'lost';
  expect((await fixture.execute(item)).ok).toBe(true);
  expect((await fixture.snapshot(item)).status).toBe('unknown');
  fixture.transport.mode = 'accepted';
  await fixture.expire(item);
  await fixture.restart();
  expect((await fixture.execute(item)).ok).toBe(true);
  expect((await fixture.snapshot(item)).status).toBe('accepted');
  expect(fixture.transport.sends.length - count).toBe(1);
  expect(fixture.transport.lookups.at(-1)).toBe(item.seed.messageId);
});
it('DOC-REPLAY lost committed HTTP response retains one original graph and same upload association', async () => {
  const { command, row } = await document.prepared();
  const actor = fixture.outgoing.principals.sender;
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
  const linked = await document.binding(row.id);
  expect(linked.message_id).not.toBeNull();
  expect((await document.accept(actor, command)).message_id).toBe(linked.message_id);
  expect(await document.binding(row.id)).toEqual(linked);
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
it.each([
  'origin-missing',
  'origin-forged',
  'payload-changed',
  'attachment-generation',
  'account-generation',
  'dialog-generation',
] as const)('DOC-FENCE %s denies private byte initiation after committed enqueue', async (kind) => {
  const item = await job(),
    count = fixture.transport.sends.length;
  const sql = {
    'origin-missing':
      'UPDATE messaging.outgoing_outbox SET original_session_reference=NULL,original_command_key=NULL WHERE tenant_id=$1 AND message_id=$2',
    'origin-forged':
      "UPDATE messaging.outgoing_outbox SET original_session_reference=jsonb_set(original_session_reference::jsonb,'{integrity}',to_jsonb(repeat('0',64)))::text WHERE tenant_id=$1 AND message_id=$2",
    'payload-changed': "UPDATE messaging.messages SET text='forged' WHERE tenant_id=$1 AND id=$2",
    'attachment-generation':
      'UPDATE media.attachment_uploads SET generation=generation+1 WHERE tenant_id=$1 AND message_id=$2',
    'account-generation':
      'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
    'dialog-generation':
      'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1 AND id=$2',
  };
  const id =
    kind === 'account-generation'
      ? item.seed.accountId
      : kind === 'dialog-generation'
        ? item.seed.subjectId
        : item.seed.messageId;
  await fixture.outgoing.state.admin.query(sql[kind], [item.seed.tenantId, id]);
  expect((await fixture.execute(item)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(count);
});
it('DOC-ACL actual group revoke after document enqueue denies current worker', async () => {
  const item = await job(),
    count = fixture.transport.sends.length,
    actors = fixture.outgoing.principals;
  expect((await fixture.outgoing.groups(actors.admin, actors.sender.actorId, [])).status).toBe(200);
  try {
    expect((await fixture.execute(item)).ok).toBe(false);
    expect(fixture.transport.sends.length).toBe(count);
  } finally {
    expect(
      (await fixture.outgoing.groups(actors.admin, actors.sender.actorId, actors.sender.groupIds))
        .status,
    ).toBe(200);
  }
});
it('DOC-AUTH original logout forbids document egress', async () => {
  const item = await job(),
    count = fixture.transport.sends.length;
  expect(
    (await fixture.outgoing.client.post(fixture.outgoing.principals.sender, 'auth/logout', {}))
      .status,
  ).toBe(200);
  expect((await fixture.execute(item)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(count);
});

import { DocumentClient } from '../fixtures/capability-adoption-document.js';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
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
async function configureCapability(input: Readonly<Record<string, unknown>>): Promise<void> {
  const response = await fetch(fixture.outgoing.client.base + '/__caps/config', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  expect(response.status).toBe(200);
}
it.each(['authorization', 'observation', 'scope', 'replay', 'result'])(
  'CAP forged or replayed %s is rejected by genuine044 consume',
  async (tamper) => {
    const { command, row } = await document.prepared(),
      actor = fixture.outgoing.principals.sender;
    await configureCapability({ tamper });
    try {
      expect((await document.send(actor, command)).status).toBeGreaterThanOrEqual(400);
      expect((await document.binding(row.id)).message_id).toBeNull();
    } finally {
      await configureCapability({ tamper: null });
    }
    expect((await document.send(actor, command)).status).toBe(202);
  },
);

it.each(['account', 'resource', 'tenant', 'action'])(
  'CAP wrong %s cannot borrow an uploaded document operation',
  async (kind) => {
    const { command, row } = await document.prepared(),
      actor = fixture.outgoing.principals.sender;
    const other = await fixture.outgoing.command(actor, 0);
    const request =
      kind === 'account'
        ? { ...command, account_id: other.account_id }
        : kind === 'resource'
          ? { ...other, attachment_ids: [row.id] }
          : kind === 'action'
            ? { ...command, operation: 'message.voice' }
            : command;
    const principal = kind === 'tenant' ? fixture.outgoing.principals.foreign : actor;
    expect((await document.send(principal, request)).status).toBeGreaterThanOrEqual(400);
    expect((await document.binding(row.id)).message_id).toBeNull();
  },
);

it('CAP revoked resource access precedes changed-payload idempotency conflict', async () => {
  const { command } = await document.prepared(),
    actor = fixture.outgoing.principals.sender;
  await document.accept(actor, command);
  expect(
    (await fixture.outgoing.groups(fixture.outgoing.principals.admin, actor.actorId, [])).status,
  ).toBe(200);
  try {
    const response = await document.send(actor, { ...command, text: 'changed-after-revoke' });
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await response.json()).not.toMatchObject({ error: { code: 'IDEMPOTENCY_CONFLICT' } });
  } finally {
    expect(
      (
        await fixture.outgoing.groups(
          fixture.outgoing.principals.admin,
          actor.actorId,
          actor.groupIds,
        )
      ).status,
    ).toBe(200);
  }
});

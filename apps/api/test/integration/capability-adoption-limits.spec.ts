import { DocumentClient } from '../fixtures/capability-adoption-document.js';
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
async function configureCapability(input: Readonly<Record<string, unknown>>): Promise<void> {
  const response = await fetch(fixture.outgoing.client.base + '/__caps/config', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  expect(response.status).toBe(200);
}
async function capabilityState() {
  const response = await fetch(fixture.outgoing.client.base + '/__caps/state');
  return z
    .object({ observations: z.number(), paused: z.boolean(), maxSqlAtObservation: z.number() })
    .parse(await response.json());
}
it.each([
  { name: 'false', support: false, bytes: 52428800, mode: 'ok' },
  { name: 'unknown', support: null, bytes: 52428800, mode: 'ok' },
  { name: 'missing byte limit', support: true, bytes: null, mode: 'ok' },
  { name: 'zero byte limit', support: true, bytes: 0, mode: 'ok' },
  { name: 'smaller advertised ceiling', support: true, bytes: 1, mode: 'ok' },
  { name: 'provider unavailable', support: true, bytes: 52428800, mode: 'error' },
])('CAP denial $name leaves no enqueue and fresh observation recovers', async (input) => {
  const { command, row } = await document.prepared(),
    actor = fixture.outgoing.principals.sender;
  await configureCapability(input);
  try {
    expect((await document.send(actor, command)).status).toBeGreaterThanOrEqual(400);
    expect((await document.binding(row.id)).message_id).toBeNull();
  } finally {
    await configureCapability({ support: true, bytes: 52428800, mode: 'ok' });
  }
  expect((await document.send(actor, command)).status).toBe(202);
});
it('CAP network observation holds no open SQL transaction', async () => {
  const { command } = await document.prepared();
  expect((await document.send(fixture.outgoing.principals.sender, command)).status).toBe(202);
  expect((await capabilityState()).maxSqlAtObservation).toBe(0);
});

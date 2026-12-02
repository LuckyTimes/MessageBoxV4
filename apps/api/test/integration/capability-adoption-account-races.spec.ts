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
import { changeAfterObservation } from '../fixtures/capability-adoption-changes.js';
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
it.each(['config', 'resource', 'native', 'generation', 'disabled', 'disconnected'] as const)(
  'CAP fresh consume rejects changed %s after network observation',
  async (change) => {
    const { command, row } = await document.prepared(),
      actor = fixture.outgoing.principals.sender;
    await configureCapability({ mode: 'pause' });
    const pending = document.send(actor, command);
    await vi.waitFor(
      async () => {
        expect((await capabilityState()).paused).toBe(true);
      },
      { timeout: 3000 },
    );
    const restore = await changeAfterObservation(fixture, command, change);
    await configureCapability({ mode: 'release' });
    try {
      expect((await pending).status).toBeGreaterThanOrEqual(400);
      expect((await document.binding(row.id)).message_id).toBeNull();
    } finally {
      await restore?.();
      await configureCapability({ mode: 'ok' });
    }
  },
);

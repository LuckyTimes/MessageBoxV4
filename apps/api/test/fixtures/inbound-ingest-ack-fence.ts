import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { ProviderInboundFacade } from '../../src/modules/connections/index.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import { inboundCase } from './inbound-ingest-assertions.js';
export async function inboundAckFence(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    gateway = f.app.get(ProviderInboundFacade);
  const original = gateway.acknowledgeWithSession.bind(gateway);
  let entered: () => void = () => undefined,
    release: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  gateway.acknowledgeWithSession = async (...args) => {
    entered();
    await hold;
    return original(...args);
  };
  f.state.beforeAck = async () => {
    const row = await f.gateway.auth.database.admin.query<{ enabled: boolean }>(
      'SELECT enabled FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      [c.origin.tenantId, c.origin.accountId],
    );
    assert.equal(row.rows[0]?.enabled, true);
  };
  const before = f.state.acks,
    worker = f.http(c.token);
  await ready;
  try {
    let disabled = false;
    const lifecycle = f.gateway.disable(c.scenario).then(() => {
      disabled = true;
    });
    await delay(25);
    assert.equal(disabled, false);
    release();
    const response = await worker;
    assert.equal(response.status, 201);
    assert.equal(f.state.acks, before + 1);
    await lifecycle;
    assert.equal(disabled, true);
  } finally {
    release();
    gateway.acknowledgeWithSession = original;
    f.state.beforeAck = null;
    await worker;
  }
  results.push(
    'fresh readback COMMIT through native ACK holds continuous genuine full session fences: actual ConnectionFacade disable blocks at former gap and completes only after ACK',
  );
}

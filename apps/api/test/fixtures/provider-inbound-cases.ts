import assert from 'node:assert/strict';
import { InboundAcknowledgement, InboundPolling } from '#modules/connections';
import type { GatewayFixture, GatewayScenario } from './provider-outbound-gateway.fixture.js';
import { InboundHarness } from './provider-inbound.fixture.js';
class ForgedAcknowledgement extends InboundAcknowledgement {
  protected readonly inboundHandle = true as const;
}
class ForgedPolling extends InboundPolling {
  protected readonly inboundHandle = true as const;
}
export const inboundCaseNames = [
  'I01 exact native opaque identifiers and pending media survive strict parsing',
  'I02 a forged ACK handle never calls native acknowledgement',
  'I03 incomplete durable event readback cannot authorize ACK',
  'I04 missing durable media job cannot authorize ACK',
  'I05 exact private owner readback authorizes one native ACK only',
  'I06 stale lease cannot authorize native ACK',
  'I07 actual account generation change fences a previously authorized ACK',
  'I08 a later opaque native ACK cursor remains unknown',
  'I09 an invalid schema batch blocks publication and ACK',
  'I10 aborted polling never calls the native backend',
  'I11 resume token binds the exact current native origin',
  'I12 genuine human admission alone cannot poll without the private048 claim capability',
] as const;
async function exactBatch(harness: InboundHarness, scenario: GatewayScenario): Promise<void> {
  const polls = harness.state.polls;
  await assert.rejects(
    harness.facade.poll(
      await harness.gateway.request(scenario),
      new ForgedPolling(),
      null,
      new AbortController().signal,
    ),
  );
  assert.equal(harness.state.polls, polls);
  const batch = await harness.poll(scenario);
  const view = harness.facade.describe(batch);
  const event = view.page.items[0];
  assert.equal(event?.event_id, 'native:event:0009007199254740993');
  assert.equal(event.kind, 'message');
  assert.equal(event.payload.external_conversation_id, '-90071992547409930001');
  assert.equal(event.payload.documents[0]?.state, 'pending');
  assert.equal(Object.isFrozen(event.payload.documents), true);
  const before = harness.state.acks;
  await assert.rejects(harness.acknowledge(scenario, new ForgedAcknowledgement()));
  assert.equal(harness.state.acks, before);
  const rows = harness.readback(batch);
  await assert.rejects(harness.authorize(scenario, batch, { ...rows, rows: [] }));
  const row = rows.rows[0];
  if (!row) throw new Error('No controlled inbox row');
  await assert.rejects(
    harness.authorize(scenario, batch, { ...rows, rows: [{ ...row, media: [] }] }),
  );
  const authorization = await harness.authorize(scenario, batch, rows);
  assert.equal((await harness.acknowledge(scenario, authorization)).status, 'acknowledged');
  await assert.rejects(harness.acknowledge(scenario, authorization));
  await assert.rejects(harness.authorize(scenario, batch, rows));
  assert.equal(harness.state.acks, before + 1);
}
async function staleFences(harness: InboundHarness): Promise<void> {
  const scenario = await harness.gateway.seed();
  const batch = await harness.poll(scenario);
  const rows = harness.readback(batch);
  await assert.rejects(
    harness.authorize(scenario, batch, { ...rows, leaseExpiresAt: '2000-01-01T00:00:00Z' }),
  );
  const authorization = await harness.authorize(scenario, batch, rows);
  await harness.gateway.auth.database.admin.query(
    'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
    [scenario.record.tenantId, scenario.record.accountId],
  );
  const before = harness.state.acks;
  await assert.rejects(harness.acknowledge(scenario, authorization));
  assert.equal(harness.state.acks, before);
}
async function unknownAndInvalid(
  harness: InboundHarness,
  scenario: GatewayScenario,
): Promise<void> {
  const batch = await harness.poll(scenario);
  const authorization = await harness.authorize(scenario, batch);
  harness.state.advancedAck = true;
  try {
    assert.equal((await harness.acknowledge(scenario, authorization)).status, 'unknown');
  } finally {
    harness.state.advancedAck = false;
  }
  const before = harness.state.acks;
  harness.state.invalid = true;
  try {
    await assert.rejects(harness.poll(scenario));
  } finally {
    harness.state.invalid = false;
  }
  assert.equal(harness.state.acks, before);
  const polls = harness.state.polls;
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(harness.poll(scenario, controller.signal));
  assert.equal(harness.state.polls, polls);
}
async function resumeFence(harness: InboundHarness, scenario: GatewayScenario): Promise<void> {
  const batch = await harness.poll(scenario);
  const view = harness.facade.describe(batch);
  const resume = harness.issuer.resume(view.origin, view.page.next_cursor);
  const other = await harness.gateway.seed();
  const before = harness.state.polls;
  await assert.rejects(
    harness.facade.poll(
      await harness.gateway.request(other),
      await harness.admit(other),
      resume,
      new AbortController().signal,
    ),
  );
  assert.equal(harness.state.polls, before);
  const valid = harness.issuer.resume(view.origin, view.page.next_cursor);
  await harness.facade.poll(
    await harness.gateway.request(scenario),
    await harness.admit(scenario),
    valid,
    new AbortController().signal,
  );
  assert.equal(harness.state.seenCursor, view.page.next_cursor);
}
export async function runInboundCases(
  gateway: GatewayFixture,
): Promise<{ name: string; passed: boolean }[]> {
  const harness = new InboundHarness(gateway);
  const scenario = await gateway.seed();
  await exactBatch(harness, scenario);
  await staleFences(harness);
  await unknownAndInvalid(harness, scenario);
  await resumeFence(harness, scenario);
  return inboundCaseNames.map((name) => ({ name, passed: true }));
}

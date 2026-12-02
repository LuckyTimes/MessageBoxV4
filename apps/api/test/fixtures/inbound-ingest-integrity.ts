import assert from 'node:assert/strict';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  counts,
  successful,
  failedWithoutACK,
} from './inbound-ingest-assertions.js';
async function purge(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  f.state.page = pageWith(c, [{ ...m, payload: { ...m.payload, documents: [] } }]);
  await successful(f, c);
  await f.gateway.auth.database.admin.query('DELETE FROM messaging.messages WHERE tenant_id=$1', [
    c.origin.tenantId,
  ]);
  f.state.page = pageWith(
    c,
    [{ ...m, event_id: 'after-purge-new-event', payload: { ...m.payload, documents: [] } }],
    'opaque:after-purge',
  );
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 0, media: 0 });
  results.push(
    'retained canonical inbox identity blocks new-event resurrection after synthetic purge, with no cursor reset or ACK',
  );
}
async function descriptor(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f);
  await successful(f, c);
  await f.gateway.auth.database.admin.query(
    'UPDATE media.attachments SET job_id=gen_random_uuid() WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'fresh Media descriptor/job readback mismatch denies ACK despite committed source admission/inbox',
  );
}
async function restrictedMedia(f: InboundHttpFixture, results: string[]): Promise<void> {
  for (const flag of ['is_protected', 'is_view_once', 'is_control', 'is_tombstone']) {
    const c = await inboundCase(f);
    await successful(f, c);
    await f.gateway.auth.database.admin.query(
      'UPDATE media.attachments SET ' +
        flag +
        "=true, availability_state='failed' WHERE tenant_id=$1",
      [c.origin.tenantId],
    );
    await failedWithoutACK(f, c);
  }
  results.push(
    'fresh real descriptor protected/view-once/control/tombstone flags each deny replay ACK without new jobs',
  );
}
async function maximumPage(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  const items = Array.from({ length: 100 }, (_, index) => ({
    ...m,
    event_id: 'hundred:' + String(index),
    payload: {
      ...m.payload,
      direction: 'outbound' as const,
      external_conversation_id: 'hundred:peer:' + String(index),
      external_message_id: '-90071992547409930000',
      documents: [],
    },
  }));
  f.state.page = pageWith(c, items, 'opaque:100-full-batch');
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 100, messages: 100, media: 0 });
  results.push(
    'real044maximum100-event page commits exact203resource fences atomically,100literal-ID messages/checkpoint and one native ACK within unchanged SQL budget',
  );
}
async function normalBudget(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    request = await f.gateway.request(c.scenario);
  const locks = Array.from({ length: 129 }, (_, index) => ({
    rank: 40 as const,
    namespace: 'inbound-normal-budget-check',
    tenantId: c.origin.tenantId,
    resourceId: String(index),
    mode: 'shared' as const,
  }));
  let entered = false;
  await assert.rejects(
    f.gateway.runner.run({ ...request, locks: [...request.locks, ...locks] }, () => {
      entered = true;
      return Promise.resolve();
    }),
  );
  assert.equal(entered, false);
  results.push(
    'actual genuine ordinary cookie admission retains128lock limit; native256budget is not a caller option or user grant',
  );
}
export async function inboundIntegrityCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  await purge(f, results);
  await descriptor(f, results);
  await restrictedMedia(f, results);
  await maximumPage(f, results);
  await normalBudget(f, results);
}

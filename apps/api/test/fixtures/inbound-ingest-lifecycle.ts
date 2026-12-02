import assert from 'node:assert/strict';
import { CurrentInboundAccounts } from '../../src/modules/connections/infrastructure/provider-inbound-accounts.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  messageOf,
  pageWith,
  inboundCase,
  counts,
  successful,
  failedWithoutACK,
} from './inbound-ingest-assertions.js';
async function currentAccountFences(f: InboundHttpFixture, results: string[]): Promise<void> {
  const changes = [
    ['disabled', 'enabled=false'],
    ['archived', 'archived=true,enabled=false'],
    ['native disconnected', 'native_connected=false'],
    ['generation', 'account_generation=account_generation+1'],
    ['config', 'config_version=config_version+1'],
    ['resource', 'resource_revision=resource_revision+1'],
    ['cutoff', "accept_messages_after=accept_messages_after+interval '1 microsecond'"],
  ] as const;
  for (const [name, change] of changes) {
    const c = await inboundCase(f),
      before = f.state.polls;
    await f.gateway.auth.database.admin.query(
      'UPDATE connections.accounts SET ' + change + ' WHERE tenant_id=$1 AND id=$2',
      [c.origin.tenantId, c.origin.accountId],
    );
    await failedWithoutACK(f, c);
    assert.equal(f.state.polls, before);
    assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
    results.push(
      'actual current account ' +
        name +
        ' disagrees with private source: renewal/poll/own writes/ACK denied',
    );
  }
}
async function workspaceAndSource(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f);
  await f.gateway.auth.database.admin.query(
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
    [c.origin.tenantId],
  );
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push('current workspace suspension denies genuine service bootstrap before ingress');
  const d = await inboundCase(f),
    reference = f.reference(d.origin.tenantId);
  const bad = f.register({ ...reference }),
    before = f.state.polls;
  const denied = await f.http(bad);
  assert(denied.status >= 400);
  assert.equal(f.state.polls, before);
  assert.deepEqual(await counts(f, d), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'copied owner runtime reference has no private native provenance; no poll/SQL business writes',
  );
}
async function renewedCurrentOrigin(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f);
  const m = messageOf(c);
  f.state.page = pageWith(
    c,
    [
      {
        ...m,
        event_id: 'reconnect-ignored',
        payload: { ...m.payload, occurred_at: '2000-01-01T00:00:00Z' },
      },
      m,
    ],
    c.page.next_cursor,
  );
  await successful(f, c);
  const cutoff = c.origin.effectiveCutoff;
  await f.gateway.auth.database.admin.query(
    'UPDATE connections.accounts SET account_generation=account_generation+1,config_version=config_version+1,resource_revision=resource_revision+1 WHERE tenant_id=$1 AND id=$2',
    [c.origin.tenantId, c.origin.accountId],
  );
  const origin = await f.gateway.runner.run(
    await f.gateway.request(c.scenario),
    async (scope) =>
      (await f.gateway.app.get(CurrentInboundAccounts).capture(scope, c.origin.accountId)).origin,
  );
  assert.equal(origin.effectiveCutoff, cutoff);
  f.source.change(f.reference(c.origin.tenantId), {
    origin,
    runtimeEpoch: 'controlled-reconnect:2',
  });
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 2, messages: 1, media: 1 });
  assert.equal(f.state.cursor, c.page.next_cursor);
  results.push(
    'genuine renewed generation/config/resource/epoch adopts a new immutable claim on same native identity/cutoff and resumes durable opaque checkpoint without reset/duplicates',
  );
}
export async function inboundLifecycleCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  await currentAccountFences(f, results);
  await workspaceAndSource(f, results);
  await renewedCurrentOrigin(f, results);
}

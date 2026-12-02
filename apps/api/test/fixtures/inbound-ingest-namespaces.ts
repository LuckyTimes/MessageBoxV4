import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { CurrentInboundAccounts } from '../../src/modules/connections/infrastructure/provider-inbound-accounts.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  messageOf,
  pageWith,
  successful,
  type InboundCase,
} from './inbound-ingest-assertions.js';
async function secondAccount(f: InboundHttpFixture, c: InboundCase): Promise<InboundCase> {
  const accountId = randomUUID();
  await f.gateway.auth.database.admin.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,resource_revision,config_version,account_generation,native_binding,native_connected,accept_messages_after) SELECT $1::uuid,tenant_id,provider,name,enabled,archived,resource_revision,config_version,account_generation,jsonb_set(native_binding,'{nativeAccountId}',to_jsonb($1::text)),native_connected,accept_messages_after FROM connections.accounts WHERE tenant_id=$2 AND id=$3",
    [accountId, c.origin.tenantId, c.origin.accountId],
  );
  const scenario = { actor: c.scenario.actor, record: { ...c.scenario.record, accountId } };
  const origin = await f.gateway.runner.run(
    await f.gateway.request(scenario),
    async (scope) =>
      (await f.gateway.app.get(CurrentInboundAccounts).capture(scope, accountId)).origin,
  );
  const reference = f.source.reference(origin),
    token = f.register(reference);
  const page = {
    ...c.page,
    items: c.page.items.map((e) => ({ ...e, account_id: origin.nativeAccountId })),
  };
  return { ...c, scenario, origin, page, token };
}
export async function inboundNamespaceCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  const c = await inboundCase(f),
    m = messageOf(c);
  f.state.page = pageWith(
    c,
    [{ ...m, payload: { ...m.payload, documents: [] } }],
    c.page.next_cursor,
  );
  await successful(f, c);
  const other = await secondAccount(f, c),
    om = messageOf(other);
  f.state.page = pageWith(
    other,
    [{ ...om, payload: { ...om.payload, documents: [] } }],
    other.page.next_cursor,
  );
  await successful(f, other);
  const chat = {
    ...m,
    event_id: 'same-message-id-other-chat',
    payload: {
      ...m.payload,
      documents: [],
      external_conversation_id: 'other-literal-chat',
      conversation_kind: 'group' as const,
    },
  };
  f.state.page = pageWith(c, [chat], 'opaque:other-chat');
  await successful(f, c);
  const rows = await f.gateway.auth.database.admin.query<{
    id: string;
    account_id: string;
    external_id: string;
  }>('SELECT id,account_id,external_id FROM messaging.messages WHERE tenant_id=$1', [
    c.origin.tenantId,
  ]);
  assert.equal(rows.rows.length, 3);
  assert.equal(new Set(rows.rows.map((row) => row.id)).size, 3);
  assert.equal(new Set(rows.rows.map((row) => row.account_id)).size, 2);
  assert.equal(new Set(rows.rows.map((row) => row.external_id)).size, 1);
  results.push(
    'same literal native event/message IDs across two real accounts in one tenant and distinct chats remain separate canonical rows; no RLS-only/account/peer-name merge',
  );
}

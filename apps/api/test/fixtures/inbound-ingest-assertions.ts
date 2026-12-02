import assert from 'node:assert/strict';
import type { NativeInboundEnvelope, NativeInboundPage } from '#modules/connections';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
export type InboundCase = Awaited<ReturnType<InboundHttpFixture['seed']>> &
  Readonly<{ token: string }>;
export async function inboundCase(
  f: InboundHttpFixture,
  cutoff?: string,
  provider?: import('#modules/connections').InboundOrigin['provider'],
): Promise<InboundCase> {
  const c = await f.seed(cutoff, provider);
  f.state.beforeAck = null;
  f.state.unknownAck = false;
  f.state.page = c.page;
  return { ...c, token: f.register(f.reference(c.origin.tenantId)) };
}
export function messageOf(c: InboundCase): Extract<NativeInboundEnvelope, { kind: 'message' }> {
  const message = c.page.items[0];
  if (message?.kind !== 'message') throw new Error('Missing message fixture');
  return message;
}
export function pageWith(
  c: InboundCase,
  items: readonly NativeInboundEnvelope[],
  cursor = 'opaque:next:00001',
): NativeInboundPage {
  return { ...c.page, items, next_cursor: cursor };
}
export async function counts(
  f: InboundHttpFixture,
  c: InboundCase,
): Promise<Readonly<{ inbox: number; messages: number; media: number }>> {
  const row = await f.gateway.auth.database.admin.query<{
    inbox: number;
    messages: number;
    media: number;
  }>(
    'SELECT (SELECT count(*)::int FROM messaging.inbound_inbox WHERE tenant_id=$1) inbox,(SELECT count(*)::int FROM messaging.messages WHERE tenant_id=$1) messages,(SELECT count(*)::int FROM media.attachments WHERE tenant_id=$1) media',
    [c.origin.tenantId],
  );
  const value = row.rows[0];
  assert(value);
  return value;
}
export async function successful(f: InboundHttpFixture, c: InboundCase): Promise<void> {
  const result = await f.http(c.token);
  assert.equal(result.status, 201, JSON.stringify(result.body));
}
export async function failedWithoutACK(f: InboundHttpFixture, c: InboundCase): Promise<void> {
  const before = f.state.acks;
  const result = await f.http(c.token);
  assert(result.status >= 400, JSON.stringify(result));
  assert.equal(f.state.acks, before);
}

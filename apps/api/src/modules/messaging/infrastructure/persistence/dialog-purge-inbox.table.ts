import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { inboundInbox as i } from './inbound-ingest.table.js';
import { callInboxPurgePolicy } from './call-purge-policy.js';
import { activeRoute, stagedBoundary } from './dialog-purge-dispatch.table.js';
import { conversations as c } from './conversations.table.js';
const tenant = sql`nullif(current_setting('messagebox.tenant_id', true),'')::uuid`;
const quarantine = sql`jsonb_build_object('disposition','quarantined','eventId',${i.eventId},'envelopeFingerprint',${i.envelopeFingerprint},'inboxId',${i.id},'media','[]'::jsonb)`;
export const purgeInboxUpdate = pgPolicy('inbound_inbox_purge_redact', {
  for: 'update',
  to: 'mb4_runtime',
  using: sql`${i.tenantId} = ${tenant} and (
    (${i.envelope}->>'kind' in ('message','status','read_receipt','conversation') and exists (
      select 1 from ${c} where ${c.tenantId}=${tenant} and ${c.accountId}=${i.accountId}
      and ${c.kind}='direct' and ${c.externalId}=${i.envelope}#>>'{payload,external_conversation_id}'
      and exists (${activeRoute(i.accountId, c.id)})))
    or (${i.target} is null and ${i.media}='[]'::jsonb and ${callInboxPurgePolicy(i)}))`,
  withCheck: sql`${i.tenantId}=${tenant} and ${i.target} is null and ${i.media}='[]'::jsonb and (
    (${stagedBoundary} is not null and ${i.envelope}=jsonb_build_object('kind','purged_dialog','boundaryId',${stagedBoundary})
      and ${i.disposition}=${quarantine}) or
    (nullif(current_setting('messagebox.call_purge_boundary',true),'') is not null and
      ${i.envelope}=jsonb_build_object('kind','purged_call','boundaryId',current_setting('messagebox.call_purge_boundary',true))
      and ${i.disposition}=${quarantine}))`,
}).link(i);

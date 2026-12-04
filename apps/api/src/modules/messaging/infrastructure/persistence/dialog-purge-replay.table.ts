import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { messages as m } from './messages.table.js';
import { callHistories as h } from './call-history.table.js';
import {
  dialogPurgeRoutes as r,
  dialogPurgeBoundaries as b,
  dialogPurgeTombstones as t,
} from './dialog-purge-state.js';

import { dialogCreationCuts as cuts } from './dialog-creation-cuts.table.js';
import { subjects as s } from './subjects.table.js';
import { inboundStreams as stream } from './inbound-ingest.table.js';
import { conversations as c } from './conversations.table.js';

const e = m.creationEvidence;
const provenCreation = sql`${m.direction}='inbound' and ${m.source}='live'
  and ${e}->>'status'='after' and ${e}->>'nativeMessageId'=${m.externalId}
  and ${e}->>'rawSha256' ~ '^[0-9a-f]{64}$'
  and ${e}->>'eventId'=nullif(current_setting('messagebox.creation_event',true),'')
  and exists(select 1 from ${cuts} join ${b} on ${b.tenantId}=${cuts.tenantId} and ${b.id}=${cuts.boundaryId}
    join ${s} on ${s.tenantId}=${b.tenantId} and ${s.id}=${b.subjectId}
    join ${c} on ${c.tenantId}=${s.tenantId} and ${c.subjectId}=${s.id} and ${c.id}=${cuts.conversationId}
    join ${stream} on ${stream.tenantId}=${cuts.tenantId} and ${stream.accountId}=${cuts.accountId}
    where ${cuts.tenantId}=${m.tenantId} and ${cuts.accountId}=${m.accountId} and ${cuts.conversationId}=${m.conversationId}
    and ${s.id}=${m.subjectId} and ${s.archivedAt} is null and ${s.dialogGeneration}=${b.dialogGeneration}+1
    and not exists (select 1 from ${b} newer where newer.tenant_id=${s.tenantId} and newer.subject_id=${s.id}
      and newer.dialog_generation>${b.dialogGeneration})
    and ${c.accountId}=${m.accountId} and ${c.kind}='direct' and ${c.identity}->>'messenger'='telegram'
    and ${c.identity}->>'external_peer_id'=${c.externalId} and ${c.externalId}=${cuts.binding}#>>'{route,peerId}'
    and ${e}->'binding'=${cuts.binding} and ${e}->'cut'=${cuts.cut}
    and ${stream.sourceId}=${cuts.binding}->>'sourceId' and ${stream.origin}=${cuts.binding}->'origin'
    and ${stream.leaseExpiresAt}>statement_timestamp()
    and (${e}->>'ptsCount')::bigint>0 and (${e}->>'pts')::bigint-(${e}->>'ptsCount')::bigint>=(${cuts.cut}->>'pts')::bigint)`;

export const messageReplayFence = pgPolicy('messages_purge_replay_guard', {
  as: 'restrictive',
  for: 'insert',
  to: 'mb4_runtime',
  withCheck: sql`
    not exists (select 1 from ${t} where ${t.tenantId}=${m.tenantId} and ${t.kind}='message' and ${t.accountId}=${m.accountId}
      and ${t.conversationId}=${m.conversationId} and (${t.identityId}=${m.id} or ${t.externalId}=${m.externalId}))
    and ((${provenCreation}) or (${m.direction}='outbound' and ${m.source}='local') or (
      not exists(select 1 from ${r} where ${r.tenantId}=${m.tenantId} and ${r.accountId}=${m.accountId} and ${r.conversationId}=${m.conversationId})
      and not exists(select 1 from ${b} where ${b.tenantId}=${m.tenantId} and ${b.subjectId}=${m.subjectId})))`,
}).link(m);
export const callReplayFence = pgPolicy('call_histories_purge_replay_guard', {
  as: 'restrictive',
  for: 'insert',
  to: 'mb4_runtime',
  withCheck: sql`
    not exists (select 1 from ${t} where ${t.tenantId}=${h.tenantId} and ${t.kind}='call' and ${t.accountId}=${h.accountId}
      and ${t.nativeGeneration}=${h.nativeGeneration} and ${t.identityId}=${h.callId})`,
}).link(h);

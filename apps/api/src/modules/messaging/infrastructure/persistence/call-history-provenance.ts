import { sql, type SQL } from 'drizzle-orm';
import { callHistories, callHistoryReceipts, callHistoryRevisions } from './call-history.table.js';
import { conversations } from './conversations.table.js';
import { dialogPurgeBoundaries, dialogPurgeTombstones } from './dialog-purge-state.js';
import { inboundInbox } from './inbound-ingest.table.js';

function hasPurgeForSubject(subject: SQL | typeof callHistories.subjectId, after?: SQL) {
  const h = callHistories;
  const b = dialogPurgeBoundaries;
  return sql`exists (select 1 from ${b}
    where ${b.tenantId} = ${h.tenantId} and ${b.subjectId} = ${subject}
    ${after ?? sql``})`;
}

function callRouteWasPurged(): SQL {
  const h = callHistories;
  const t = dialogPurgeTombstones;
  return sql`(${hasPurgeForSubject(h.subjectId)} or exists (
    select 1 from ${t} where ${t.tenantId} = ${h.tenantId}
      and ${t.accountId} = ${h.accountId} and ${t.conversationId} = ${h.conversationId}
      and ${t.kind} = 'call'))`;
}

function hasCurrentCallProvenance(dialogGeneration: number): SQL {
  const h = callHistories;
  const r = callHistoryReceipts;
  const b = dialogPurgeBoundaries;
  // Archive and resume may advance the generation without erasing history.
  return sql`(${r.provenanceSubjectId} = ${h.subjectId}
    and ${r.dialogGeneration} <= ${dialogGeneration}
    and not ${hasPurgeForSubject(h.subjectId, sql`and ${b.dialogGeneration} > ${r.dialogGeneration}`)})`;
}

function hasCommittedCallReceipt(provenance: SQL, exactRevision: SQL): SQL {
  const h = callHistories;
  const r = callHistoryReceipts;
  const i = inboundInbox;
  const c = conversations;
  return sql`exists (select 1 from ${r}
    join ${i} on ${i.tenantId} = ${r.tenantId} and ${i.id} = ${r.id}
      and ${i.accountId} = ${h.accountId}
    join ${c} on ${c.tenantId} = ${h.tenantId} and ${c.id} = ${h.conversationId}
      and ${c.subjectId} = ${h.subjectId} and ${c.accountId} = ${h.accountId}
    where ${r.tenantId} = ${h.tenantId} and ${r.historyId} = ${h.id}
      and ${i.envelope}->>'kind' = 'call'
      and (${r.provenanceSubjectId} is not null or lower(${i.envelope}->>'account_id') = ${h.accountId}::text)
      and lower(${i.envelope}#>>'{payload,call_id}') = ${h.callId}::text
      and lower(${i.envelope}#>>'{payload,generation}') = ${h.nativeGeneration}::text
      and ${i.envelope}#>>'{payload,external_conversation_id}' = ${c.externalId}
      and ${i.envelope}->>'event_id' = ${i.eventId}
      and ${i.disposition}->>'disposition' = 'persisted'
      and ${i.disposition}->>'inboxId' = ${i.id}::text
      and ${i.disposition}->>'envelopeFingerprint' = ${i.envelopeFingerprint}
      and (${r.dialogGeneration} is null or ${i.disposition}->>'eventId' = ${i.eventId})
      and ${i.target} is null and ${i.media} = '[]'::jsonb
      and (${provenance}) ${exactRevision})`;
}

export function publishedCallReceipt(dialogGeneration: number): SQL {
  const h = callHistories;
  const r = callHistoryReceipts;
  const i = inboundInbox;
  const revision = callHistoryRevisions;
  const provenance = sql`${hasCurrentCallProvenance(dialogGeneration)} or (
    not ${callRouteWasPurged()} and (
      ${r.provenanceSubjectId} is null or
      (${r.provenanceSubjectId} <> ${h.subjectId}
        and not ${hasPurgeForSubject(sql`${r.provenanceSubjectId}`)})))`;
  const t = dialogPurgeTombstones;
  const receipt = hasCommittedCallReceipt(
    provenance,
    sql`and lower(${revision.snapshot}->>'call_id') = ${h.callId}::text
      and lower(${revision.snapshot}->>'generation') = ${h.nativeGeneration}::text
      and (${i.envelope}->'payload') - 'call_id' - 'generation'
      = ${revision.snapshot} - 'call_id' - 'generation'`,
  );
  return sql`not exists (select 1 from ${t}
    where ${t.tenantId} = ${h.tenantId} and ${t.accountId} = ${h.accountId}
      and ${t.kind} = 'call' and ${t.nativeGeneration} = ${h.nativeGeneration}
      and ${t.identityId} = ${h.callId}) and ${receipt}`;
}

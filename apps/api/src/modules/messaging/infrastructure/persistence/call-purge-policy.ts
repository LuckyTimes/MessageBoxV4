import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { conversations } from './conversations.table.js';
import { dialogPurgeBoundaries, dialogPurgeTombstones } from './dialog-purge-state.js';
import { subjects } from './subjects.table.js';

type CallKey = Readonly<{
  tenantId: SQLWrapper;
  accountId: SQLWrapper;
  nativeGeneration: SQLWrapper;
  callId: SQLWrapper;
}>;

export function erasedCallKey(key: CallKey): SQL {
  const t = dialogPurgeTombstones;
  return sql`${t.tenantId} = ${key.tenantId}
    and ${t.accountId} = ${key.accountId}
    and ${t.kind} = 'call'
    and ${t.nativeGeneration} = ${key.nativeGeneration}
    and ${t.identityId} = ${key.callId}`;
}

export const purgeBoundarySetting = 'messagebox.call_purge_boundary';

export function activeCallPurge(key: CallKey, route: SQLWrapper): SQL {
  const t = dialogPurgeTombstones;
  const b = dialogPurgeBoundaries;
  return sql`exists (select 1 from ${t} join ${b}
    on ${b.tenantId} = ${t.tenantId} and ${b.id} = ${t.boundaryId}
    join ${subjects} on ${subjects.tenantId} = ${b.tenantId}
      and ${subjects.id} = ${b.subjectId} and ${subjects.archivedAt} is not null
      and ${subjects.version} = ${b.subjectVersion} and ${subjects.dialogGeneration} = ${b.dialogGeneration}
    join ${conversations} on ${conversations.tenantId} = ${t.tenantId}
      and ${conversations.id} = ${t.conversationId} and ${conversations.accountId} = ${t.accountId}
      and ${conversations.subjectId} = ${b.subjectId} and ${conversations.kind} = 'direct'
    where ${erasedCallKey(key)} and ${route}
      and ${b.id}::text = nullif(current_setting('messagebox.call_purge_boundary', true), ''))`;
}

export function callInboxPurgePolicy(row: {
  tenantId: SQLWrapper;
  accountId: SQLWrapper;
  envelope: SQLWrapper;
}): SQL {
  const envelope = row.envelope;
  // Guard the cast for malformed legacy JSON.
  const uuid = (field: SQLWrapper) => sql`case when ${field} ~*
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then (${field})::uuid end`;
  return sql`${envelope}->>'kind' = 'call' and ${activeCallPurge(
    {
      tenantId: row.tenantId,
      accountId: row.accountId,
      nativeGeneration: uuid(sql`${envelope}#>>'{payload,generation}'`),
      callId: uuid(sql`${envelope}#>>'{payload,call_id}'`),
    },
    sql`${conversations.externalId} = ${envelope}#>>'{payload,external_conversation_id}'`,
  )}`;
}

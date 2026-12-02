import { sql, type SQL } from 'drizzle-orm';
import type { CheckedAccessReadPlan } from '#modules/access';
import type { HistoryOrderKey } from '../../domain/history.js';
import type { HistoryMessageQuery } from '../../application/history-repository.js';
import {
  historySubjects,
  historyMessages,
  historySessions,
  historyConversations,
  messageReadPredicate,
} from '../history-access-predicate.js';
import { subjects } from './subjects.table.js';
import { messages } from './messages.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { conversations } from './conversations.table.js';
import { providerReadWatermarks as watermark } from './message-reads.table.js';
import { providerReadBoundaries as boundary } from './provider-read-boundaries.table.js';

export function historyTimestamp(value: SQL): SQL<string | null> {
  return sql<string | null>`to_char(${value} at time zone 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"+00:00"')`;
}
function keyTuple(key: HistoryOrderKey): SQL {
  return sql`(${key[0]}::timestamptz, ${key[1]}::timestamptz,
    ${key[2]}::text, ${key[3]}::int, ${key[4]}::text)`;
}
export function historyBoundary(
  tuple: SQL,
  key: HistoryOrderKey | null,
  direction: 'older' | 'newer',
): SQL {
  if (key === null) return sql`true`;
  return direction === 'newer'
    ? sql`${tuple} > ${keyTuple(key)}`
    : sql`${tuple} < ${keyTuple(key)}`;
}
export function historyFloor(tuple: SQL, key: HistoryOrderKey | null): SQL {
  return key === null ? sql`true` : sql`${tuple} >= ${keyTuple(key)}`;
}
export function historyMessageEligibility(
  plan: CheckedAccessReadPlan,
  query: HistoryMessageQuery,
  visibility: 'active_only' | 'include_archived' = 'active_only',
): SQL {
  const activeSubject =
    visibility === 'active_only' ? sql`and ${historySubjects.archivedAt} is null` : sql``;
  const cutoff =
    query.accounts.length === 0
      ? sql`false`
      : sql`(${sql.join(
          query.accounts.map(
            (account) => sql`(
      ${historyMessages.accountId} = ${account.accountId}::uuid
      and ${historyMessages.occurredAt} >= ${account.effectiveCutoff}::timestamptz)`,
          ),
          sql` or `,
        )})`;
  return sql`from ${messages} as ${historyMessages}
    inner join ${subjects} as ${historySubjects}
      on ${historySubjects.id} = ${historyMessages.subjectId}
        and ${historySubjects.tenantId} = ${historyMessages.tenantId}
    inner join ${conversations} as ${historyConversations}
      on ${historyConversations.id} = ${historyMessages.conversationId}
        and ${historyConversations.accountId} = ${historyMessages.accountId}
        and ${historyConversations.tenantId} = ${historyMessages.tenantId}
        and ${historyConversations.subjectId} = ${historySubjects.id}
    left join ${responsibilities} as ${historySessions}
      on ${historySessions.id} = ${historyMessages.sessionId}
        and ${historySessions.tenantId} = ${historyMessages.tenantId}
    where ${historyMessages.subjectId} = ${query.subjectId}::uuid
      ${activeSubject}
      and ${messageReadPredicate(plan)} and ${cutoff}`;
}
function providerReadSnapshot(): SQL {
  const peer = sql`(${historyConversations.identity}->>'external_peer_id')`;
  return sql`(select jsonb_build_object(
    'tenantId', ${watermark.tenantId},
    'peerId', ${watermark.externalConversationId},
    'nativeIdentityFingerprint', ${watermark.nativeIdentityFingerprint},
    'maxMessageId', ${watermark.maxMessageId},
    'observedAt', to_char(${watermark.observedAt} at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
    from ${watermark}
    left join ${boundary} on ${boundary.tenantId} = ${watermark.tenantId}
      and ${boundary.accountId} = ${watermark.accountId}
      and ${boundary.externalConversationId} = ${watermark.externalConversationId}
    where ${watermark.tenantId} = ${historyMessages.tenantId}
      and ${watermark.accountId} = ${historyMessages.accountId}
      and ${watermark.externalConversationId} = ${peer}
      and ${historyConversations.kind} = 'direct'
      and jsonb_typeof(${historyConversations.identity}) = 'object'
      and ${historyConversations.identity}->>'messenger' = 'telegram'
      and jsonb_typeof(${historyConversations.identity}->'external_peer_id') = 'string'
      and ${peer} ~ '^[1-9][0-9]{0,18}$'
      and (length(${peer}) < 19 or ${peer} collate "C" <= '9223372036854775807')
      and ${watermark.boundaryEpoch} = coalesce(${boundary.epoch}, 0)
      and ${watermark.nativeIdentityFingerprint} is not null
      and not coalesce(${boundary.blocked}, false))`;
}
export function historyMessagesStatement(
  plan: CheckedAccessReadPlan,
  query: HistoryMessageQuery,
): SQL {
  const tuple = sql`(${historyMessages.occurredAt},
    coalesce(${historySessions.startedAt}, ${historyMessages.occurredAt}),
    coalesce(${historySessions.id}::text, ''), 1, ${historyMessages.id}::text)`;
  const direction = query.direction === 'newer' ? sql`asc` : sql`desc`;
  return sql`select
    ${historyMessages.id} as id,
    ${historyTimestamp(sql`${historyMessages.occurredAt}`)} as "occurredAt",
    ${historyMessages.sessionId} as "sessionId",
    ${historyTimestamp(sql`${historySessions.startedAt}`)} as "sessionStartedAt",
    ${historyMessages.conversationId} as "conversationId",
    ${historyConversations.kind} as "conversationKind",
    ${historyMessages.accountId} as "accountId",
    ${historyMessages.externalId} as "externalMessageId",
    ${historyMessages.source} as source, ${historyMessages.direction} as direction,
    ${historyMessages.author} as author, ${historyMessages.sender} as sender,
    ${historyMessages.text} as text, ${historyMessages.content} as content,
    ${providerReadSnapshot()} as "providerRead",
    ${historyMessages.status} as status, ${historyMessages.attachmentIds} as "attachmentIds",
    ${historyMessages.attachmentBindingProof} as "attachmentBindingProof"
    ${historyMessageEligibility(plan, query, 'include_archived')}
      and ${historyBoundary(tuple, query.boundary, query.direction)}
    order by ${tuple} ${direction} limit 51`;
}

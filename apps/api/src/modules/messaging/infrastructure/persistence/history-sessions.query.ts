import { sql, type SQL } from 'drizzle-orm';
import type { CheckedAccessReadPlan } from '#modules/access';
import type { HistoryServiceQuery } from '../../application/history-repository.js';
import {
  historySubjects,
  historyMessages,
  historySessions,
  subjectReadPredicate,
  sessionHistoryPredicate,
} from '../history-access-predicate.js';
import { subjects } from './subjects.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import {
  historyMessageEligibility,
  historyTimestamp,
  historyBoundary,
  historyFloor,
} from './history-messages.query.js';

export function historyServicesStatement(
  plan: CheckedAccessReadPlan,
  query: HistoryServiceQuery,
): SQL {
  const tuple = sql`(occurred_at, session_time, session_key, phase, id)`;
  const direction = query.direction === 'newer' ? sql`asc` : sql`desc`;
  return sql`with visible_message_sessions as (
      select distinct ${historyMessages.sessionId} as id
      ${historyMessageEligibility(plan, query, 'include_archived')}
        and ${historyMessages.sessionId} is not null
    ), eligible_sessions as (
      select ${historySessions}.* from ${responsibilities} as ${historySessions}
      cross join ${subjects} as ${historySubjects}
      where ${historySubjects.id} = ${query.subjectId}::uuid
        and ${subjectReadPredicate(plan)} and ${sessionHistoryPredicate(plan)}
        and (${historySessions.subjectId} = ${query.subjectId}::uuid
          or exists(select 1 from visible_message_sessions v
            where v.id = ${historySessions.id}))
    ), facts as (
      select r.id::text || ':start' as id, 'session_started'::text as kind,
        r.started_at as occurred_at, r.started_at as session_time,
        r.id::text as session_key, 0 as phase, r.id as session_id,
        r.owner_user_id, r.group_id, r.started_by_user_id as actor_user_id,
        null::text as close_reason
      from eligible_sessions r
      union all
      select r.id::text || ':end', 'session_ended'::text,
        r.ended_at, r.started_at, r.id::text, 2, r.id,
        r.owner_user_id, r.group_id, r.ended_by_user_id, r.close_reason
      from eligible_sessions r where r.ended_at is not null
    )
    select id, kind, ${historyTimestamp(sql`occurred_at`)} as "occurredAt",
      ${historyTimestamp(sql`session_time`)} as "sessionStartedAt",
      session_id as "sessionId", owner_user_id as "ownerUserId",
      group_id as "groupId", actor_user_id as "actorUserId", close_reason as "closeReason"
    from facts
    where ${historyBoundary(tuple, query.boundary, query.direction)}
      and ${historyFloor(tuple, query.floor)}
    order by ${tuple} ${direction} limit ${query.limit}`;
}

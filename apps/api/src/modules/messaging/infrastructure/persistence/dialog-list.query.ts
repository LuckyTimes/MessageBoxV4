import type { HistoryCutoffAccount } from '../../application/history-repository.js';
import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { CheckedAccessReadPlan } from '#modules/access';
import { currentSubjectAccess } from './contact-list.query.js';
import { subjects } from './subjects.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { messages } from './messages.table.js';
import { contacts } from './contacts.table.js';
import {
  historySubjects,
  historyMessages,
  messageReadPredicate,
} from '../history-access-predicate.js';
import { unreadCountExpression, readCutoff } from '../message-reads-adapter.js';

function previewProjection(plan: CheckedAccessReadPlan) {
  return sql`(SELECT jsonb_build_object('id', ${historyMessages.id},
    'occurred_at', ${historyMessages.occurredAt}, 'text', ${historyMessages.text},
    'has_attachments', cardinality(${historyMessages.attachmentIds}) > 0)
    FROM ${messages} AS ${historyMessages}
    WHERE ${messageReadPredicate(plan)}
    ORDER BY ${historyMessages.occurredAt} DESC, ${historyMessages.id} DESC LIMIT 1)`;
}
function previewSortProjection(plan: CheckedAccessReadPlan) {
  return sql`(SELECT floor(extract(epoch FROM ${historyMessages.occurredAt}))::bigint::text
    FROM ${messages} AS ${historyMessages}
    WHERE ${messageReadPredicate(plan)}
    ORDER BY ${historyMessages.occurredAt} DESC, ${historyMessages.id} DESC LIMIT 1)`;
}
function unassignedProjection(plan: CheckedAccessReadPlan) {
  return sql`(SELECT count(*)::integer FROM ${messages} AS ${historyMessages}
    WHERE ${messageReadPredicate(plan)} AND ${historyMessages.sessionId} IS NULL)`;
}
function conversationProjection(plan: CheckedAccessReadPlan) {
  return sql`(SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', ${conversations.id}, 'account_id', ${conversations.accountId},
    'external_conversation_id', ${conversations.externalId}, 'kind', ${conversations.kind},
    'identity', jsonb_build_object('messenger', ${conversations.identity}->'messenger',
      'external_peer_id', ${conversations.identity}->'external_peer_id',
      'username', ${conversations.identity}->'username', 'phone', ${conversations.identity}->'phone')
    ) ORDER BY ${conversations.id}), '[]'::jsonb)
    FROM ${conversations} WHERE ${conversations.tenantId}=${plan.tenantId}::uuid
      AND ${conversations.subjectId}=${subjects.id})`;
}
function responsibilityProjection(plan: CheckedAccessReadPlan) {
  return sql`coalesce((SELECT jsonb_build_object('present', true, 'value',
    CASE WHEN ${plan.isTenantAdmin}::boolean
      OR ${inArray(responsibilities.groupId, [...plan.userGroupIds])}
    THEN jsonb_build_object('state','active','session_id',${responsibilities.id},
      'owner_user_id',${responsibilities.ownerUserId},'group_id',${responsibilities.groupId})
    ELSE 'null'::jsonb END)
    FROM ${responsibilities} WHERE ${responsibilities.tenantId}=${plan.tenantId}::uuid
      AND ${responsibilities.subjectId}=${subjects.id} AND ${responsibilities.endedAt} IS NULL),
    jsonb_build_object('present',false,'value',jsonb_build_object('state','none')))->'value'`;
}
function candidatePredicate(plan: CheckedAccessReadPlan) {
  return and(
    eq(subjects.tenantId, plan.tenantId),
    isNull(subjects.archivedAt),
    currentSubjectAccess(plan),
    or(
      sql`EXISTS (SELECT 1 FROM ${contacts} WHERE ${contacts.tenantId}=${subjects.tenantId}
        AND ${contacts.id}=${subjects.id})`,
      sql`EXISTS (SELECT 1 FROM ${conversations}
        WHERE ${conversations.tenantId}=${subjects.tenantId}
        AND ${conversations.subjectId}=${subjects.id})`,
    ),
  );
}
function rowProjection(plan: CheckedAccessReadPlan, accounts: readonly HistoryCutoffAccount[]) {
  return sql`jsonb_build_object('id', ${subjects.id}, 'kind', ${subjects.kind},
    'display_name', ${subjects.displayName}, 'current_group_id', ${subjects.currentGroupId},
    'conversations', ${conversationProjection(plan)},
    'responsibility', ${responsibilityProjection(plan)},
    'preview', ${previewProjection(plan)},
    'preview_sort_epoch_seconds', ${previewSortProjection(plan)},
    'unassigned_count', ${unassignedProjection(plan)}, 'unread_count', ${unreadCountExpression(plan, readCutoff(accounts))})`;
}

/** One statement; neither a discovery cap nor a page is applied before full authorized projection. */
export function dialogListStatement(
  plan: CheckedAccessReadPlan,
  accounts: readonly HistoryCutoffAccount[],
): SQL {
  return sql`SELECT floor(extract(epoch FROM statement_timestamp()))::bigint::text AS now_epoch_seconds,
    coalesce(jsonb_agg(${rowProjection(plan, accounts)} ORDER BY ${subjects.id}), '[]'::jsonb) AS items
    FROM ${subjects}
    JOIN ${subjects} AS ${historySubjects}
      ON ${historySubjects.tenantId}=${subjects.tenantId} AND ${historySubjects.id}=${subjects.id}
    WHERE ${candidatePredicate(plan)}`;
}

/** Uncapped owning account discovery under T10X, before cutoff validation and list fingerprinting. */
export function dialogUnreadAccountsStatement(plan: CheckedAccessReadPlan): SQL {
  const route = sql<boolean>`${historyMessages.accountId} = ${conversations.accountId}
    and ${historyMessages.conversationId} = ${conversations.id}`;
  return sql`SELECT DISTINCT ${conversations.accountId} AS "accountId"
    FROM ${subjects}
    JOIN ${subjects} AS ${historySubjects}
      ON ${historySubjects.tenantId}=${subjects.tenantId} AND ${historySubjects.id}=${subjects.id}
    JOIN ${conversations}
      ON ${conversations.tenantId}=${subjects.tenantId}
        AND ${conversations.subjectId}=${subjects.id}
    WHERE ${candidatePredicate(plan)} AND ${unreadCountExpression(plan, route)} > 0
    ORDER BY ${conversations.accountId}`;
}

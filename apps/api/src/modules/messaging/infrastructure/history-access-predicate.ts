import { inArray, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { CheckedAccessReadPlan } from '#modules/access';
import { conversations } from './persistence/conversations.table.js';
import { messages } from './persistence/messages.table.js';
import { responsibilities } from './persistence/dialog-sessions.table.js';
import { subjects } from './persistence/subjects.table.js';

export const historySubjects = alias(subjects, 'history_subject');
export const historyMessages = alias(messages, 'history_message');
export const historySessions = alias(responsibilities, 'history_session');
export const historyConversations = alias(conversations, 'history_conversation');

/**
 * Internal query composition only. The repository must obtain this plan through
 * AccessReadFacade.revalidate in the same live transaction under tenant-authority S.
 * These SQL fragments are not resource permissions or independently reusable proofs.
 */
export function subjectReadPredicate(plan: CheckedAccessReadPlan): SQL<boolean> {
  return sql<boolean>`
    ${historySubjects.tenantId} = ${plan.tenantId}::uuid
    and (
      ${plan.isTenantAdmin}
      or ${inArray(historySubjects.currentGroupId, [...plan.userGroupIds])}
      or (
        ${historySubjects.currentGroupId} is null
        and exists (
          select 1 from ${conversations} as ${historyConversations}
          where ${historyConversations.tenantId} = ${historySubjects.tenantId}
            and ${historyConversations.subjectId} = ${historySubjects.id}
            and ${inArray(historyConversations.accountId, [...plan.permittedAccountIds])}
        )
      )
    )
  `;
}

/** Historical session group only; compose with current subject authorization. */
export function sessionHistoryPredicate(plan: CheckedAccessReadPlan): SQL<boolean> {
  return sql<boolean>`
    ${historySessions.tenantId} = ${plan.tenantId}::uuid
    and (${plan.isTenantAdmin} or ${inArray(historySessions.groupId, [...plan.userGroupIds])})
  `;
}

/** Full current AND historical eligibility, before projection, counts or pagination. */
export function messageReadPredicate(plan: CheckedAccessReadPlan): SQL<boolean> {
  return sql<boolean>`
    ${historyMessages.tenantId} = ${plan.tenantId}::uuid
    and ${historyMessages.subjectId} = ${historySubjects.id}
    and ${subjectReadPredicate(plan)}
    and (
      ${plan.isTenantAdmin}
      or (
        ${historyMessages.sessionId} is not null
        and exists (
          select 1 from ${responsibilities} as ${historySessions}
          where ${historySessions.id} = ${historyMessages.sessionId}
            and ${sessionHistoryPredicate(plan)}
        )
      )
      or (
        ${historyMessages.sessionId} is null
        and (
          ${inArray(historyMessages.historyGroupId, [...plan.userGroupIds])}
          or (${historyMessages.historyGroupId} is null and ${historySubjects.currentGroupId} is null)
        )
      )
    )
  `;
}

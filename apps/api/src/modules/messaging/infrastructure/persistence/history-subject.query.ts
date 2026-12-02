import { sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { CheckedAccessReadPlan } from '#modules/access';
import { historySubjects, subjectReadPredicate } from '../history-access-predicate.js';
import { subjects } from './subjects.table.js';
import { conversations } from './conversations.table.js';

const routes = alias(conversations, 'history_subject_routes');
export function historySubjectStatement(plan: CheckedAccessReadPlan, id: string): SQL {
  return sql`select
    ${historySubjects.id} as "subjectId",
    ${historySubjects.currentGroupId} as "currentGroupId",
    jsonb_build_object(
      'subjectVersion', ${historySubjects.version},
      'assignmentVersion', ${historySubjects.assignmentVersion},
      'dialogGeneration', ${historySubjects.dialogGeneration}) as versions,
    (${historySubjects.archivedAt} is not null) as "isArchived",
    coalesce((select array_agg(distinct ${routes.accountId} order by ${routes.accountId})
      from ${conversations} as ${routes}
      where ${routes.tenantId} = ${historySubjects.tenantId}
        and ${routes.subjectId} = ${historySubjects.id}), '{}'::uuid[]) as "conversationAccountIds"
    from ${subjects} as ${historySubjects}
    where ${historySubjects.id} = ${id}::uuid
      and ${subjectReadPredicate(plan)}`;
}

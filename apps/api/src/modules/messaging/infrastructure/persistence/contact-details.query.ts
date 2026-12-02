import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ContactDetailsReader,
  canonicalContactDetailsId,
  type ContactDetailsSnapshot,
} from '../../application/contact-details.js';
import { subjects } from './subjects.table.js';
import { contacts } from './contacts.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { currentSubjectAccess } from './contact-list.query.js';
import { restoreContactDetails } from './contact-details.mapper.js';

function conversationProjection(facts: CheckedAccessReadPlan) {
  return sql`(SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', ${conversations.id}, 'accountId', ${conversations.accountId},
    'externalConversationId', ${conversations.externalId}, 'kind', ${conversations.kind},
    'identity', jsonb_build_object('messenger', ${conversations.identity}->'messenger',
      'external_peer_id', ${conversations.identity}->'external_peer_id',
      'username', ${conversations.identity}->'username', 'phone', ${conversations.identity}->'phone')
    ) ORDER BY ${conversations.id}), '[]'::jsonb)
    FROM ${conversations} WHERE ${conversations.tenantId}=${facts.tenantId}::uuid
      AND ${conversations.subjectId}=${subjects.id})`;
}
export function responsibilityProjection(facts: CheckedAccessReadPlan): SQL {
  return sql`coalesce((SELECT jsonb_build_object('present', true, 'value',
    CASE WHEN ${facts.isTenantAdmin}::boolean OR ${inArray(responsibilities.groupId, [...facts.userGroupIds])}
    THEN jsonb_build_object('state','active','sessionId',${responsibilities.id},
      'ownerUserId',${responsibilities.ownerUserId},'groupId',${responsibilities.groupId})
    ELSE 'null'::jsonb END)
    FROM ${responsibilities} WHERE ${responsibilities.tenantId}=${facts.tenantId}::uuid
      AND ${responsibilities.subjectId}=${subjects.id} AND ${responsibilities.endedAt} IS NULL),
    jsonb_build_object('present',false,'value',jsonb_build_object('state','none')))->'value'`;
}
function detailsStatement(facts: CheckedAccessReadPlan, id: string) {
  return sql`SELECT ${subjects.id} AS id, ${subjects.displayName} AS "displayName",
    ${contacts.phones}::text AS phones, ${subjects.currentGroupId} AS "currentGroupId",
    jsonb_build_object('subjectVersion', ${subjects.version},
      'assignmentVersion', ${subjects.assignmentVersion}, 'dialogGeneration', ${subjects.dialogGeneration}) AS versions,
    ${conversationProjection(facts)} AS conversations, ${responsibilityProjection(facts)} AS responsibility
    FROM ${subjects} JOIN ${contacts} ON ${contacts.tenantId}=${subjects.tenantId} AND ${contacts.id}=${subjects.id}
    WHERE ${and(eq(subjects.tenantId, facts.tenantId), eq(subjects.id, id), eq(subjects.kind, 'contact'), currentSubjectAccess(facts))}`;
}
@Injectable()
export class PostgresContactDetailsReader extends ContactDetailsReader {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly reads: AccessReadFacade,
  ) {
    super();
  }

  async find(
    scope: TransactionScope,
    plan: unknown,
    contactId: string,
  ): Promise<ContactDetailsSnapshot | null> {
    const id = canonicalContactDetailsId(contactId);
    const facts = await this.reads.revalidate(scope, plan);
    const binding = this.assertRead(scope, id);
    const result = await this.database.resolve(scope, binding).execute(detailsStatement(facts, id));
    await this.reads.revalidate(scope, plan);
    this.assertRead(scope, id);
    if (result.rows.length > 1) throw new DatabaseUnavailableError();
    return result.rows[0] ? restoreContactDetails(result.rows[0]) : null;
  }
  private assertRead(scope: TransactionScope, id: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: id,
      mode: 'shared',
    });
    return binding;
  }
}

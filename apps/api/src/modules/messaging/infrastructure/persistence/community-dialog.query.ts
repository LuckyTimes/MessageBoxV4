import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CommunityDialogQuery,
  CommunityDialogReader,
  CurrentCommunityDialogReader,
  type CommunityDialogCandidate,
  type CommunityDialogLookup,
  type CommunityOpenTarget,
} from '../../application/community-dialog-reader.js';
import { GetSessionStateUseCase } from '../../application/get-session-state.use-case.js';
import { SessionStateReader } from '../../application/session-state.facade.js';
import { currentSubjectAccess } from './contact-list.query.js';
import { conversations } from './conversations.table.js';
import { subjects } from './subjects.table.js';

@Injectable()
export class PostgresCommunityDialogQuery extends CommunityDialogQuery {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async find(
    scope: TransactionScope,
    input: CommunityDialogLookup | CommunityOpenTarget,
    facts: CheckedAccessReadPlan,
  ): Promise<CommunityDialogCandidate | undefined> {
    const binding = this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: input.account.accountId,
      mode: 'shared',
    });
    const db = this.database.resolve(scope, binding);
    const [row] = await db
      .select({
        subjectId: subjects.id,
        conversationId: conversations.id,
        generation: subjects.dialogGeneration,
        version: subjects.version,
        assignmentVersion: subjects.assignmentVersion,
      })
      .from(conversations)
      .innerJoin(
        subjects,
        and(
          eq(subjects.tenantId, conversations.tenantId),
          eq(subjects.id, conversations.subjectId),
        ),
      )
      .where(
        and(
          eq(conversations.tenantId, facts.tenantId),
          eq(conversations.accountId, input.account.accountId),
          eq(conversations.externalId, input.childId),
          eq(conversations.kind, 'group'),
          sql`${conversations.identity}->>'messenger' = 'whatsapp'`,
          sql`${conversations.identity}->>'external_peer_id' = ${input.childId}`,
          isNull(subjects.archivedAt),
          'sourceSubjectId' in input
            ? ne(subjects.id, input.sourceSubjectId)
            : input.subjectScope.kind === 'dialog_iframe'
              ? eq(subjects.id, input.subjectScope.subjectId)
              : undefined,
          currentSubjectAccess(facts),
        ),
      );
    return row;
  }
}

export const sessionReadExports = [SessionStateReader, CommunityDialogReader];
export const sessionReadProviders = [
  GetSessionStateUseCase,
  { provide: CommunityDialogReader, useClass: CurrentCommunityDialogReader },
  { provide: CommunityDialogQuery, useClass: PostgresCommunityDialogQuery },
];

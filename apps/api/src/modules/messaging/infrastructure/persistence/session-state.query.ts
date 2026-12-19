import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { MessageBoxUuid, MessageBoxSessionStateResponse } from '@app/contracts';
import { AccessFacade, AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { SessionStateReader, type SessionState } from '../../application/session-state.facade.js';
import { currentSubjectAccess } from './contact-list.query.js';
import { responsibilityProjection } from './contact-details.query.js';
import { claimGroups } from './dialog-list.mapper.js';
import { subjects } from './subjects.table.js';
import { conversations } from './conversations.table.js';

const storedState = MessageBoxSessionStateResponse.omit({
  responsibility: true,
  claim_group_ids: true,
}).extend({
  conversations: z.array(z.strictObject({ account_id: MessageBoxUuid })),
  responsibility: z
    .discriminatedUnion('state', [
      z.strictObject({ state: z.literal('none') }),
      z.strictObject({
        state: z.literal('active'),
        sessionId: MessageBoxUuid,
        ownerUserId: MessageBoxUuid,
        groupId: MessageBoxUuid,
      }),
    ])
    .nullable(),
});
function statement(facts: CheckedAccessReadPlan, id: string) {
  return sql`SELECT jsonb_build_object(
    'subject_id', ${subjects.id}, 'subject_version', ${subjects.version},
    'assignment_version', ${subjects.assignmentVersion}, 'dialog_generation', ${subjects.dialogGeneration},
    'current_group_id', ${subjects.currentGroupId},
    'responsibility', ${responsibilityProjection(facts)},
    'conversations', (SELECT coalesce(jsonb_agg(jsonb_build_object('account_id', ${conversations.accountId})), '[]'::jsonb)
      FROM ${conversations} WHERE ${conversations.tenantId}=${facts.tenantId}::uuid
      AND ${conversations.subjectId}=${subjects.id})) AS state
    FROM ${subjects} WHERE ${and(eq(subjects.tenantId, facts.tenantId), eq(subjects.id, id), currentSubjectAccess(facts))}`;
}
function restore(value: unknown, facts: CheckedAccessReadPlan): SessionState {
  const parsed = z.strictObject({ state: storedState }).safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const state = parsed.data.state,
    active = state.responsibility;
  const responsibility =
    active?.state === 'active'
      ? Object.freeze({
          state: active.state,
          session_id: active.sessionId,
          owner_user_id: active.ownerUserId,
          group_id: active.groupId,
        })
      : active === null
        ? null
        : Object.freeze({ state: 'none' as const });
  return Object.freeze({
    subject_id: state.subject_id,
    subject_version: state.subject_version,
    assignment_version: state.assignment_version,
    dialog_generation: state.dialog_generation,
    current_group_id: state.current_group_id,
    responsibility,
    claim_group_ids: claimGroups(state, facts),
  });
}
@Injectable()
export class PostgresSessionStateReader extends SessionStateReader {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
  ) {
    super();
  }
  async find(
    scope: TransactionScope,
    plan: unknown,
    subjectId: string,
  ): Promise<SessionState | null> {
    const facts = await this.reads.revalidate(scope, plan);
    const binding = this.assertRead(scope, subjectId);
    const result = await this.database.resolve(scope, binding).execute(statement(facts, subjectId));
    await this.reads.revalidate(scope, plan);
    this.assertRead(scope, subjectId);
    if (result.rows.length > 1) throw new DatabaseUnavailableError();
    return result.rows[0] ? restore(result.rows[0], facts) : null;
  }
  async findCurrent(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
  ): Promise<SessionState | null> {
    const context = await this.access.resolveCurrentContext(scope, {
      kind: this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie',
      proof,
    });
    return this.find(scope, await this.reads.create(scope, context), subjectId);
  }
  findInContext(
    scope: TransactionScope,
    context: unknown,
    subjectId: string,
  ): Promise<SessionState | null> {
    return this.reads.create(scope, context).then((plan) => this.find(scope, plan, subjectId));
  }
  private assertRead(scope: TransactionScope, subjectId: string) {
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
      resourceId: subjectId,
      mode: 'shared',
    });
    return binding;
  }
}

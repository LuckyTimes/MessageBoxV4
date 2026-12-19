import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, ilike, inArray, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ContactListRepository,
  type ContactListSnapshot,
  type BindingCandidateSearch,
  type BindingCandidate,
} from '../../application/contact-list.repository.js';
import { contacts } from './contacts.table.js';
import { subjects } from './subjects.table.js';
import { conversations } from './conversations.table.js';
import { restoreContactList } from './contact-list.mapper.js';

export function currentSubjectAccess(facts: CheckedAccessReadPlan): SQL | undefined {
  const fallback = sql`EXISTS (SELECT 1 FROM ${conversations}
    WHERE ${conversations.tenantId} = ${facts.tenantId}::uuid
    AND ${conversations.subjectId} = ${subjects.id}
    AND ${inArray(conversations.accountId, [...facts.permittedAccountIds])})`;
  return or(
    sql`${facts.isTenantAdmin}::boolean`,
    inArray(subjects.currentGroupId, [...facts.userGroupIds]),
    and(isNull(subjects.currentGroupId), fallback),
  );
}
function fullContactProjection(facts: CheckedAccessReadPlan, query: string) {
  const where = and(
    eq(subjects.tenantId, facts.tenantId),
    eq(subjects.kind, 'contact'),
    ilike(subjects.displayName, '%' + query + '%'),
    currentSubjectAccess(facts),
  );
  // One PostgreSQL statement supplies both the complete visible list and its trusted clock.
  return sql`SELECT floor(extract(epoch from statement_timestamp()))::bigint::text AS now_epoch_seconds,
    coalesce(jsonb_agg(projected.item ORDER BY projected.display_name, projected.id), '[]'::jsonb) AS items
    FROM (
      SELECT ${subjects.id} AS id, ${subjects.displayName} AS display_name,
        jsonb_build_object('id', ${subjects.id}, 'display_name', ${subjects.displayName},
          'phones', ${contacts.phones}::text, 'identities', (
            SELECT coalesce(jsonb_agg(${conversations.identity} ORDER BY ${conversations.id}), '[]'::jsonb)
            FROM ${conversations}
            WHERE ${conversations.tenantId} = ${facts.tenantId}::uuid
              AND ${conversations.subjectId} = ${subjects.id}
          )) AS item
      FROM ${subjects} JOIN ${contacts}
        ON ${contacts.tenantId} = ${subjects.tenantId} AND ${contacts.id} = ${subjects.id}
      WHERE ${where}
    ) projected`;
}
@Injectable()
export class PostgresContactListRepository extends ContactListRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly access: AccessReadFacade,
  ) {
    super();
  }

  async bindingCandidates(
    scope: TransactionScope,
    plan: unknown,
    search: BindingCandidateSearch,
  ): Promise<readonly BindingCandidate[]> {
    const facts = await this.access.revalidate(scope, plan);
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const pattern = '%' + search.query.replace(/[\\%_]/gu, '\\$&') + '%';
    const group =
      search.sourceGroupId === null
        ? isNull(subjects.currentGroupId)
        : eq(subjects.currentGroupId, search.sourceGroupId);
    const rows = await this.database
      .resolve(scope, binding)
      .select({ id: subjects.id, displayName: subjects.displayName })
      .from(subjects)
      .innerJoin(
        contacts,
        and(eq(contacts.tenantId, subjects.tenantId), eq(contacts.id, subjects.id)),
      )
      .where(
        and(
          eq(subjects.tenantId, facts.tenantId),
          eq(subjects.kind, 'contact'),
          ne(subjects.id, search.sourceId),
          isNull(subjects.archivedAt),
          ilike(subjects.displayName, pattern),
          search.after === undefined ? undefined : gt(subjects.id, search.after),
          facts.isTenantAdmin ? undefined : group,
          currentSubjectAccess(facts),
        ),
      )
      .orderBy(subjects.id)
      .limit(search.limit);
    await this.access.revalidate(scope, plan);
    return rows;
  }

  async snapshot(
    scope: TransactionScope,
    plan: unknown,
    query: string,
  ): Promise<ContactListSnapshot> {
    const facts = await this.access.revalidate(scope, plan);
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const result = await this.database
      .resolve(scope, binding)
      .execute(fullContactProjection(facts, query));
    await this.access.revalidate(scope, plan);
    if (result.rows.length !== 1) throw new DatabaseUnavailableError();
    return restoreContactList(result.rows[0]);
  }
}

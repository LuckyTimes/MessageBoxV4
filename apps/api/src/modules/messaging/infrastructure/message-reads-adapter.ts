import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  MessageReadRepository,
  type ReadQuery,
  type MarkReadCommand,
  type ReadInsertInput,
} from '../application/message-reads.js';
import { MessageReadUnavailableError, type ReadBatchFact } from '../domain/message-reads.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';
import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { CheckedAccessReadPlan } from '#modules/access';
import {
  historyMessages,
  historySubjects,
  messageReadPredicate,
  subjectReadPredicate,
} from './history-access-predicate.js';
import { responsibilities } from './persistence/dialog-sessions.table.js';
import { messages } from './persistence/messages.table.js';
import { messageReads } from './persistence/message-reads.table.js';
import { historyMessageEligibility } from './persistence/history-messages.query.js';
import type { HistoryCutoffAccount } from '../application/history-repository.js';
import { conversations } from './persistence/conversations.table.js';

export const readActiveSession = alias(responsibilities, 'read_active_session');
const previousSession = alias(responsibilities, 'read_previous_session');
const linkedMessage = alias(messages, 'read_linked_message');
const exactReceipt = alias(messageReads, 'read_exact_receipt');

/** Shared by unread and mark-read queries after current and historical authorization. */
export function activeReadMembershipPredicate(): SQL<boolean> {
  return sql<boolean>`(
    ${historyMessages.sessionId} = ${readActiveSession.id}
    or (
      ${historyMessages.sessionId} is null
      and ${historyMessages.source} = 'history'
      and ${historyMessages.occurredAt} >= ${readActiveSession.startedAt}
      and ${historyMessages.historyGroupId} = ${readActiveSession.groupId}
    )
  )`;
}

function activeSubjectPredicate(): SQL<boolean> {
  return sql<boolean>`
    ${readActiveSession.tenantId} = ${historySubjects.tenantId}
    and ${readActiveSession.subjectId} = ${historySubjects.id}
    and ${readActiveSession.endedAt} is null
  `;
}

function previousSubjectPredicate(): SQL<boolean> {
  return sql<boolean>`
    ${previousSession.tenantId} = ${historySubjects.tenantId}
    and (
      ${previousSession.subjectId} = ${historySubjects.id}
      or exists (
        select 1 from ${messages} as ${linkedMessage}
        where ${linkedMessage.tenantId} = ${historySubjects.tenantId}
          and ${linkedMessage.subjectId} = ${historySubjects.id}
          and ${linkedMessage.sessionId} = ${previousSession.id}
      )
    )
  `;
}

/**
 * Correlates to historySubjects in the caller's single authorized SQL statement.
 * Actual responsibilities determine eligibility even when their metadata is hidden.
 * Only H-authorized inbound facts contribute; this fragment grants no authority.
 */
export function unreadCountExpression(
  plan: CheckedAccessReadPlan,
  eligibility: SQL<boolean> = sql<boolean>`true`,
): SQL<number> {
  return sql<number>`(
    select count(*)::integer from ${messages} as ${historyMessages}
    where ${messageReadPredicate(plan)} and ${eligibility}
      and ${historyMessages.direction} = 'inbound'
      and (
        exists (
          select 1 from ${responsibilities} as ${readActiveSession}
          where ${activeSubjectPredicate()}
            and ${activeReadMembershipPredicate()}
            and not exists (
              select 1 from ${messageReads} as ${exactReceipt}
              where ${exactReceipt.tenantId} = ${historySubjects.tenantId}
                and ${exactReceipt.sessionId} = ${readActiveSession.id}
                and ${exactReceipt.readerId} = ${readActiveSession.ownerUserId}
                and ${exactReceipt.messageId} = ${historyMessages.id}
            )
        )
        or (
          not exists (
            select 1 from ${responsibilities} as ${readActiveSession}
            where ${activeSubjectPredicate()}
          )
          and (
            not exists (
              select 1 from ${responsibilities} as ${previousSession}
              where ${previousSubjectPredicate()}
            )
            or ${historyMessages.occurredAt} > (
              select max(${previousSession.endedAt})
              from ${responsibilities} as ${previousSession}
              where ${previousSubjectPredicate()}
            )
          )
        )
      )
  )`;
}

function readFact(row: Record<string, unknown>): ReadBatchFact {
  if (typeof row['id'] !== 'string' || typeof row['eligible'] !== 'boolean')
    throw new DatabaseUnavailableError();
  return Object.freeze({ id: row['id'], eligible: row['eligible'] });
}
export function readCutoff(accounts: readonly HistoryCutoffAccount[]): SQL<boolean> {
  const cutoffs = accounts.map(
    (account) => sql`(
    ${historyMessages.accountId} = ${account.accountId}::uuid
    and ${historyMessages.occurredAt} >= ${account.effectiveCutoff}::timestamptz
  )`,
  );
  return sql<boolean>`(
    ${historySubjects.archivedAt} is null
    and ${cutoffs.length === 0 ? sql`false` : sql`(${sql.join(cutoffs, sql` or `)})`}
    and exists (
      select 1 from ${conversations}
      where ${conversations.tenantId} = ${historyMessages.tenantId}
        and ${conversations.id} = ${historyMessages.conversationId}
        and ${conversations.accountId} = ${historyMessages.accountId}
        and ${conversations.subjectId} = ${historySubjects.id}
    )
  )`;
}

@Injectable()
export class DrizzleMessageReadRepository extends MessageReadRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async relevantAccounts(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    command: MarkReadCommand,
  ): Promise<readonly string[]> {
    if (plan.tenantId !== scope.tenantId) throw new MessageReadUnavailableError();
    const route = sql<boolean>`${historyMessages.accountId} = ${conversations.accountId}
      and ${historyMessages.conversationId} = ${conversations.id}`;
    const requested = sql`exists (
      select 1 from ${messages} as ${historyMessages}
      where ${messageReadPredicate(plan)} and ${route}
        and ${historyMessages.direction} = 'inbound'
        and ${inArray(historyMessages.id, [...command.messageIds])}
    )`;
    const rows = await this.connection(scope, command.subjectId)
      .selectDistinct({ accountId: conversations.accountId })
      .from(conversations)
      .innerJoin(
        historySubjects,
        and(
          eq(historySubjects.tenantId, conversations.tenantId),
          eq(historySubjects.id, conversations.subjectId),
        ),
      )
      .where(
        and(
          eq(historySubjects.id, command.subjectId),
          isNull(historySubjects.archivedAt),
          subjectReadPredicate(plan),
          sql`(${requested} or ${unreadCountExpression(plan, route)} > 0)`,
        ),
      );
    this.connection(scope, command.subjectId);
    return Object.freeze(rows.map((row) => row.accountId));
  }

  async facts(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    query: ReadQuery,
  ): Promise<readonly ReadBatchFact[]> {
    if (plan.tenantId !== scope.tenantId) throw new MessageReadUnavailableError();
    const command = query.command;
    const statement = sql`select ${historyMessages.id} as id,
      exists (
        select 1 from ${responsibilities} as ${readActiveSession}
        where ${activeSubjectPredicate()}
          and ${readActiveSession.id} = ${command.sessionId}::uuid
          and ${activeReadMembershipPredicate()}
      ) as eligible
      ${historyMessageEligibility(plan, {
        subjectId: command.subjectId,
        accounts: query.accounts,
        direction: 'older',
        boundary: null,
      })}
      and ${historyMessages.direction} = 'inbound'
      and ${inArray(historyMessages.id, [...command.messageIds])}`;
    const result = await this.connection(scope, command.subjectId).execute(statement);
    this.connection(scope, command.subjectId);
    return result.rows.map(readFact);
  }

  async insert(scope: TransactionScope, input: ReadInsertInput): Promise<number> {
    const permission = input.permission;
    const resource = permission.resource;
    const db = this.connection(scope, resource.subjectId);
    if (
      permission.action !== 'mark_read' ||
      resource.tenantId !== scope.tenantId ||
      resource.activeSession?.id !== input.sessionId ||
      resource.activeSession.ownerUserId !== permission.actorUserId
    )
      throw new MessageReadUnavailableError();
    if (input.messageIds.length === 0) return 0;
    const inserted = await db
      .insert(messageReads)
      .values(
        input.messageIds.map((messageId) => ({
          id: randomUUID(),
          tenantId: scope.tenantId,
          sessionId: input.sessionId,
          readerId: permission.actorUserId,
          messageId,
        })),
      )
      .onConflictDoNothing({
        target: [
          messageReads.tenantId,
          messageReads.sessionId,
          messageReads.readerId,
          messageReads.messageId,
        ],
      })
      .returning({ id: messageReads.id });
    if (inserted.length > 0)
      await db.insert(messagingChangeIntents).values({
        id: randomUUID(),
        tenantId: scope.tenantId,
        subjectId: resource.subjectId,
        subjectVersion: resource.subjectVersion,
        dialogGeneration: resource.dialogGeneration,
        reason: 'message:read',
      });
    this.connection(scope, resource.subjectId);
    return inserted.length;
  }

  async count(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
    query: ReadQuery,
  ): Promise<number> {
    const subjectId = query.command.subjectId;
    if (plan.tenantId !== scope.tenantId) throw new MessageReadUnavailableError();
    const rows = await this.connection(scope, subjectId)
      // Nest the fragment so single-table selection preserves correlated column aliases.
      .select({ unread: sql<number>`${unreadCountExpression(plan, readCutoff(query.accounts))}` })
      .from(historySubjects)
      .where(and(eq(historySubjects.id, subjectId), subjectReadPredicate(plan)));
    this.connection(scope, subjectId);
    const row = rows[0];
    if (row === undefined) throw new MessageReadUnavailableError();
    return row.unread;
  }

  private connection(scope: TransactionScope, subjectId: string): DatabaseConnection {
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (!scope.tenantId) throw new DatabaseUnavailableError();
    return this.database.resolve(scope, binding);
  }
}

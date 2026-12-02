import { Inject, Injectable } from '@nestjs/common';
import { inArray, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DomainError } from '#shared/domain/domain-error';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CallHistoryTimelineReader,
  type CallHistoryReadQuery,
  type HistoryCallLine,
} from '../../application/call-history.repository.js';
import { HistoryOwners } from '../../application/history-owners.js';
import {
  HistoryResourceUnavailableError,
  type HistoryAccountFacts,
} from '../../application/history.js';
import type { HistoryCutoffAccount } from '../../application/history-repository.js';
import {
  historySubjects,
  historyConversations,
  historySessions,
  subjectReadPredicate,
  sessionHistoryPredicate,
} from '../history-access-predicate.js';
import { historyTimestamp, historyBoundary, historyFloor } from './history-messages.query.js';
import { publishedCallReceipt } from './call-history-provenance.js';
import { callHistories, callHistoryRevisions } from './call-history.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { subjects } from './subjects.table.js';

const timelineStamp = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$/u);
const lineRow = z.strictObject({
  historyId: z.uuid(),
  stamp: timelineStamp,
  observedAt: timelineStamp,
  direction: z.enum(['inbound', 'outbound']),
  phase: z.enum(['start', 'end']),
  outcome: z
    .enum(['completed', 'local_ended', 'rejected', 'error', 'unknown', 'interrupted'])
    .nullable(),
});

function restoreCallLine(value: unknown): HistoryCallLine {
  const parsed = lineRow.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const { historyId, stamp, observedAt, direction, phase, outcome } = parsed.data;
  const id = historyId + ':' + phase;
  // Phase 1 keeps call keys distinct from session events, even when UUIDs and timestamps tie.
  const line = {
    id,
    order_key: [stamp, stamp, historyId, '1', id] as const,
    occurred_at: observedAt,
    direction,
  };
  if (phase === 'start') return { ...line, kind: 'call_started', outcome: null };
  if (outcome === null) throw new DatabaseUnavailableError();
  return { ...line, kind: 'call_ended', outcome };
}

function callHistoryAcl(plan: CheckedAccessReadPlan): SQL {
  return sql`(${plan.isTenantAdmin} or (
    ${callHistories.sessionId} is not null and exists (
      select 1 from ${responsibilities} as ${historySessions}
      where ${historySessions.id} = ${callHistories.sessionId}
        and ${historySessions.tenantId} = ${callHistories.tenantId}
        and ${historySessions.groupId} = ${callHistories.historyGroupId}
        and ${sessionHistoryPredicate(plan)}
    )
  ) or (
    ${callHistories.sessionId} is null and (
      ${inArray(callHistories.historyGroupId, [...plan.userGroupIds])}
      or (${callHistories.historyGroupId} is null and ${historySubjects.currentGroupId} is null)
    )
  ))`;
}

function visibleCallFacts(
  plan: CheckedAccessReadPlan,
  subjectId: string,
  dialogGeneration: number,
  eligible: SQL,
): SQL {
  const snapshot = callHistoryRevisions.snapshot;
  return sql`select ${callHistories.id} as history_id, publication.stamp,
        publication.observed_at::timestamptz as observed_at,
        ${snapshot}->>'direction' as direction, publication.phase, publication.outcome
      from ${callHistories}
      join selected_accounts account on account.account_id = ${callHistories.accountId}
      join ${subjects} as ${historySubjects}
        on ${historySubjects.tenantId} = ${callHistories.tenantId}
        and ${historySubjects.id} = ${callHistories.subjectId}
      join ${conversations} as ${historyConversations}
        on ${historyConversations.tenantId} = ${callHistories.tenantId}
        and ${historyConversations.id} = ${callHistories.conversationId}
        and ${historyConversations.accountId} = ${callHistories.accountId}
        and ${historyConversations.subjectId} = ${callHistories.subjectId}
      join ${callHistoryRevisions}
        on ${callHistoryRevisions.tenantId} = ${callHistories.tenantId}
        and ${callHistoryRevisions.historyId} = ${callHistories.id}
      cross join lateral (values
        ('start'::text, ${callHistoryRevisions.startStamp}, ${snapshot}->>'started_at', null::text),
        ('end'::text, ${callHistoryRevisions.endStamp}, ${snapshot}->>'ended_at', ${snapshot}->>'outcome')
      ) as publication(phase, stamp, observed_at, outcome)
      where ${callHistories.tenantId} = ${plan.tenantId}::uuid
        and ${callHistories.subjectId} = ${subjectId}::uuid
        and ${historySubjects.dialogGeneration} = ${dialogGeneration}
        and ${subjectReadPredicate(plan)} and ${callHistoryAcl(plan)} and (${eligible})
        and ${historyConversations.kind} = 'direct'
        and ${historyConversations.identity}->>'messenger' = 'telegram'
        and ${historyConversations.identity}->>'external_peer_id' = ${historyConversations.externalId}
        and ${snapshot}->>'external_conversation_id' = ${historyConversations.externalId}
        and publication.stamp is not null
        and publication.observed_at::timestamptz >= account.cutoff`;
}

function callHistoryStatement(
  query: CallHistoryReadQuery,
  accounts: readonly HistoryCutoffAccount[],
  facts: SQL,
): SQL {
  const accountValues = sql.join(
    accounts.map(
      ({ accountId, effectiveCutoff }) =>
        sql`(${accountId}::uuid, ${effectiveCutoff}::timestamptz)`,
    ),
    sql`, `,
  );
  const key = sql`(stamp, stamp, history_id::text, 1, history_id::text || ':' || phase)`;
  const direction = query.direction === 'newer' ? sql`asc` : sql`desc`;
  return sql`with selected_accounts(account_id, cutoff) as (values ${accountValues}), facts as (${facts})
    select history_id as "historyId", ${historyTimestamp(sql`stamp`)} as stamp,
      ${historyTimestamp(sql`observed_at`)} as "observedAt", direction, phase, outcome
    from facts
    where ${historyBoundary(key, query.boundary, query.direction)} and ${historyFloor(key, query.floor)}
    order by ${key} ${direction} limit ${query.limit}`;
}

function telegramCutoffs(
  accounts: readonly HistoryAccountFacts[],
): readonly HistoryCutoffAccount[] {
  return accounts
    .filter((account) => account.provider === 'telegram')
    .map((account) => {
      if (account.effectiveCutoff === null) throw new DatabaseUnavailableError();
      return { accountId: account.accountId, effectiveCutoff: account.effectiveCutoff };
    });
}

/** Reads still-authorized facts through the owning purge boundary. */
@Injectable()
export class PostgresCallTimelineReader extends CallHistoryTimelineReader {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly owners: HistoryOwners,
  ) {
    super();
  }

  async read(
    scope: TransactionScope,
    authorization: object,
    query: CallHistoryReadQuery,
  ): Promise<readonly HistoryCallLine[]> {
    const authority = await this.owners.authority(scope, authorization);
    const subject = authority.subject;
    if (subject.subjectId !== query.subjectId) throw new HistoryResourceUnavailableError();
    if (query.messenger !== null && query.messenger !== 'telegram') return [];
    const accounts = await this.owners.accounts(
      scope,
      authorization,
      subject.conversationAccountIds,
    );
    const telegram = telegramCutoffs(accounts);
    if (telegram.length === 0) return [];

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
      resourceId: subject.subjectId,
      mode: 'shared',
    });
    try {
      const eligibility = publishedCallReceipt(subject.dialogGeneration);
      const facts = visibleCallFacts(
        authority.current,
        subject.subjectId,
        subject.dialogGeneration,
        eligibility,
      );
      const result = await this.database
        .resolve(scope, binding)
        .execute(callHistoryStatement(query, telegram, facts));
      await this.owners.authority(scope, authorization);
      return result.rows.map(restoreCallLine);
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
}

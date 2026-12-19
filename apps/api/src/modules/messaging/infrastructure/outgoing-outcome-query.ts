import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type {
  CurrentOutgoingOutcome,
  OutgoingOutcomeQuery,
} from '../application/outgoing-command.repository.js';
import { historyMessages } from './history-access-predicate.js';
import { historyMessageEligibility } from './persistence/history-messages.query.js';
import { messages } from './persistence/messages.table.js';
import {
  outgoingOutbox as outbox,
  sendAttempts as attempts,
} from './persistence/outgoing-command.table.js';

const outcomeSchema = z.strictObject({
  intentId: z.uuid(),
  messageId: z.uuid(),
  initialAttemptId: z.uuid(),
  currentAttemptId: z.uuid(),
  status: z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']),
});
export function outgoingOutcomeStatement(
  plan: CheckedAccessReadPlan,
  query: OutgoingOutcomeQuery,
  includeOriginalSession = false,
): SQL {
  const origin = query.origin;
  const eligibility = historyMessageEligibility(plan, {
    subjectId: origin.subjectId,
    accounts: [{ accountId: query.accountId, effectiveCutoff: query.effectiveCutoff }],
    boundary: null,
    direction: 'older',
  });
  return sql`select ${outbox.intentId} as "intentId", ${messages.id} as "messageId",
    ${origin.initialAttemptId}::uuid as "initialAttemptId",
    ${outbox.currentAttemptId} as "currentAttemptId", ${messages.status} as status
    ${includeOriginalSession ? sql`, ${outbox.originalSessionReference} as "originalSessionReference"` : sql.empty()}
    from ${outbox}
    inner join ${messages} on ${messages.tenantId} = ${outbox.tenantId}
      and ${messages.id} = ${outbox.messageId}
    inner join ${attempts} on ${attempts.tenantId} = ${outbox.tenantId}
      and ${attempts.messageId} = ${outbox.messageId} and ${attempts.id} = ${outbox.currentAttemptId}
    where ${outbox.tenantId} = ${plan.tenantId}::uuid and ${outbox.actorUserId} = ${plan.actorUserId}::uuid
      and ${outbox.intentId} = ${origin.intentId}::uuid and ${outbox.messageId} = ${origin.messageId}::uuid
      and ${outbox.subjectId} = ${origin.subjectId}::uuid
      and ${outbox.accountId} = ${query.accountId}::uuid
      and ${outbox.conversationId} = ${query.conversationId}::uuid
      ${
        query.presentedOrigin === undefined
          ? sql.empty()
          : query.presentedOrigin.purpose === 'original_local_session'
            ? sql`and (${outbox.originalSessionReference} is null or ${outbox.originalSessionReference}::jsonb ->> 'purpose' = 'original_local_session')`
            : sql`and ${outbox.originalSessionReference}::jsonb = ${JSON.stringify(query.presentedOrigin)}::jsonb`
      }
      and exists (select 1 from ${attempts} where ${attempts.tenantId} = ${outbox.tenantId}
        and ${attempts.messageId} = ${outbox.messageId} and ${attempts.id} = ${origin.initialAttemptId}::uuid)
      and exists (select 1 ${eligibility}
        and ${historyMessages.id} = ${outbox.messageId}
        and ${historyMessages.accountId} = ${query.accountId}::uuid
        and ${historyMessages.conversationId} = ${query.conversationId}::uuid)`;
}
const originalOutcomeSchema = outcomeSchema.extend({
  originalSessionReference: z.string().nullable(),
});
export function restoreOriginalOutgoingOutcome(
  rows: readonly unknown[],
): Readonly<{ originalSessionReference: string | null; outcome: CurrentOutgoingOutcome }> | null {
  if (rows.length === 0) return null;
  if (rows.length !== 1) throw new DatabaseUnavailableError();
  const parsed = originalOutcomeSchema.safeParse(rows[0]);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const { originalSessionReference, ...outcome } = parsed.data;
  return { originalSessionReference, outcome: Object.freeze(outcome) };
}

export function restoreOutgoingOutcome(rows: readonly unknown[]): CurrentOutgoingOutcome | null {
  if (rows.length === 0) return null;
  if (rows.length !== 1) throw new DatabaseUnavailableError();
  const parsed = outcomeSchema.safeParse(rows[0]);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze(parsed.data);
}

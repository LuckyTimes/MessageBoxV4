import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { CheckedAccessReadPlan } from '#modules/access';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { HistoryReferenceQuery } from '../../application/history-repository.js';
import type { OwningMessageReference } from '../../application/message-resource-references.facade.js';
import { historyMessages } from '../history-access-predicate.js';
import { historyMessageEligibility } from './history-messages.query.js';

const referenceSchema = z.strictObject({
  messageId: z.uuid(),
  conversationId: z.uuid(),
  accountId: z.uuid(),
  sessionId: z.uuid().nullable(),
  attachmentIds: z.array(z.uuid()),
});
export function historyReferenceStatement(
  plan: CheckedAccessReadPlan,
  query: HistoryReferenceQuery,
): SQL {
  return sql`select
    ${historyMessages.id} as "messageId",
    ${historyMessages.conversationId} as "conversationId",
    ${historyMessages.accountId} as "accountId",
    ${historyMessages.sessionId} as "sessionId",
    ${historyMessages.attachmentIds} as "attachmentIds"
    ${historyMessageEligibility(plan, { ...query, boundary: null, direction: 'older' })}
      and ${historyMessages.id} = ${query.messageId}::uuid
    limit 1`;
}
export function restoreHistoryReference(rows: readonly unknown[]): OwningMessageReference | null {
  if (rows.length === 0) return null;
  const parsed = referenceSchema.safeParse(rows[0]);
  if (rows.length !== 1 || !parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze({
    ...parsed.data,
    attachmentIds: Object.freeze([...parsed.data.attachmentIds]),
  });
}

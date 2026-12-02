import { z } from 'zod';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { InvalidHistoryOrderError } from '../domain/history.js';
import type { HistoryReadQuery, HistoryIntegratedRead } from './history.js';
import type { HistorySubjectSnapshot } from './history-repository.js';

const querySchema = z
  .strictObject({
    subjectId: z.uuid().transform((id) => id.toLowerCase()),
    messenger: z.enum(['telegram', 'whatsapp', 'max']).nullable(),
    includeCalls: z.boolean(),
    cursor: z.string().min(1).max(4096).nullable(),
    direction: z.enum(['older', 'newer']).nullable(),
  })
  .refine((query) => (query.cursor === null) === (query.direction === null));
export function prepareHistoryRead(input: HistoryReadQuery): HistoryReadQuery {
  const parsed = querySchema.safeParse(input);
  if (!parsed.success) throw new InvalidHistoryOrderError();
  return Object.freeze(parsed.data);
}
export function prepareIntegratedHistoryRead(input: HistoryIntegratedRead): HistoryIntegratedRead {
  const parsed = z
    .strictObject({ query: querySchema, integrationProof: z.unknown() })
    .safeParse(input);
  if (!parsed.success || !Object.hasOwn(parsed.data, 'integrationProof'))
    throw new InvalidHistoryOrderError();
  return Object.freeze({
    query: Object.freeze(parsed.data.query),
    integrationProof: parsed.data.integrationProof,
  });
}
export class HistoryAccountPlanChangedError extends Error {
  constructor(readonly accountIds: readonly string[]) {
    super('History account plan changed');
  }
}
export function historyReadLocks(
  tenantId: string,
  subjectId: string,
  accounts: readonly string[],
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...[...new Set(accounts)].sort().map((id) => ({
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId,
      resourceId: id,
      mode: 'shared' as const,
    })),
    { rank: 30, namespace: 'messaging-subject', tenantId, resourceId: subjectId, mode: 'shared' },
  ];
}
export function assertHistoryAccountPlan(
  transactions: TransactionRunner,
  scope: TransactionScope,
  subject: HistorySubjectSnapshot,
): void {
  transactions.assertActive(scope, {
    rank: 10,
    namespace: 'tenant-authority',
    tenantId: scope.tenantId,
    resourceId: scope.tenantId,
    mode: 'shared',
  });
  transactions.assertActive(scope, {
    rank: 30,
    namespace: 'messaging-subject',
    tenantId: scope.tenantId,
    resourceId: subject.subjectId,
    mode: 'shared',
  });
  const planned = new Set(
    scope.locks
      .filter(
        (key) =>
          key.rank === 20 &&
          key.namespace === 'connections-account' &&
          key.tenantId === scope.tenantId,
      )
      .map((key) => key.resourceId),
  );
  if (subject.conversationAccountIds.some((id) => !planned.has(id)))
    throw new HistoryAccountPlanChangedError(Object.freeze([...subject.conversationAccountIds]));
  for (const id of subject.conversationAccountIds)
    transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode: 'shared',
    });
}
export function unavailableHistoryPlan(error: unknown): never {
  if (error instanceof HistoryAccountPlanChangedError) throw new DatabaseUnavailableError();
  throw error;
}

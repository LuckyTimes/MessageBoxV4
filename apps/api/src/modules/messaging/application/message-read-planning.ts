import type { MarkReadCommand } from './message-reads.js';
import { InvalidReadRequestError } from '../domain/message-reads.js';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import { HistoryAccountPlanChangedError } from './history-planning.js';

export function messageReadLocks(
  tenantId: string,
  subjectId: string,
  accounts: readonly string[],
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...[...new Set(accounts)].sort().map((resourceId) => ({
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId,
      resourceId,
      mode: 'shared' as const,
    })),
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    },
  ];
}
export function assertReadAccounts(
  runner: TransactionRunner,
  scope: TransactionScope,
  accountIds: readonly string[],
): void {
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
  if (accountIds.some((id) => !planned.has(id)))
    throw new HistoryAccountPlanChangedError(Object.freeze([...accountIds]));
  for (const id of accountIds)
    runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode: 'shared',
    });
}

export function captureReadCommand(command: MarkReadCommand): MarkReadCommand {
  const messageIds = command.messageIds.map((id) => id.toLowerCase());
  if (new Set(messageIds).size !== messageIds.length) throw new InvalidReadRequestError();
  return Object.freeze({
    ...command,
    subjectId: command.subjectId.toLowerCase(),
    sessionId: command.sessionId.toLowerCase(),
    messageIds: Object.freeze(messageIds),
  });
}

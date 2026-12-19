import { randomUUID } from 'node:crypto';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';

type DialogTransaction = Readonly<{
  tenantId: string;
  proof: unknown;
  subjectId?: string;
  accounts?: readonly string[];
  deadline?: number;
}>;

export function runDialogTransaction<T>(
  runner: TransactionRunner,
  { tenantId, proof, subjectId, accounts = [], deadline }: DialogTransaction,
  work: (scope: TransactionScope) => Promise<T>,
): Promise<T> {
  const locks = dialogLocks(tenantId, subjectId, accounts);
  const timeoutMs = deadline === undefined ? undefined : deadline - performance.now();
  if (timeoutMs !== undefined && timeoutMs <= 0) throw new DatabaseUnavailableError();
  return runner.run({ admission: proof, operationId: randomUUID(), locks, timeoutMs }, work);
}

function dialogLocks(
  tenantId: string,
  subjectId: string | undefined,
  accounts: readonly string[],
): LockPlan {
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    },
    ...[...new Set(accounts)].sort().map((id) => ({
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId,
      resourceId: id,
      mode: 'shared' as const,
    })),
    ...(subjectId
      ? [
          {
            rank: 30 as const,
            namespace: 'messaging-subject',
            tenantId,
            resourceId: subjectId,
            mode: 'exclusive' as const,
          },
        ]
      : []),
  ];
}

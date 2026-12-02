import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  TransactionScope,
  LockPlan,
  TrustedTenantBinding,
} from '#platform/database/transaction-scope';

type CommandIdentity = Readonly<{ subjectId: string; idempotencyKey: string }> &
  (
    | Readonly<{ operation: 'transfer' }>
    | Readonly<{ operation: 'channel-consent'; accountId: string }>
  );
function commandLocks(binding: TrustedTenantBinding, command: CommandIdentity): LockPlan {
  const tenantId = binding.tenantId;
  const accounts: LockPlan =
    command.operation === 'channel-consent'
      ? [
          {
            rank: 20,
            namespace: 'connections-account',
            tenantId,
            resourceId: command.accountId,
            mode: 'shared',
          },
        ]
      : [];
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...accounts,
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: command.subjectId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: binding.actorId + ':' + command.idempotencyKey,
      mode: 'exclusive',
    },
  ];
}
@Injectable()
export class DialogTransferTransaction {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async execute<Result>(
    headers: LocalMutationHeaders,
    input: CommandIdentity,
    operation: (scope: TransactionScope, proof: unknown) => Promise<Result>,
  ): Promise<Result> {
    const originalHeaders = Object.freeze({ ...headers });
    const command = Object.freeze({ ...input });
    const intent = await this.mutations.prepare(originalHeaders);
    try {
      return await this.run(intent, command, operation);
    } finally {
      this.mutations.finish(intent);
    }
  }
  private run<Result>(
    intent: object,
    command: CommandIdentity,
    operation: (scope: TransactionScope, proof: unknown) => Promise<Result>,
  ): Promise<Result> {
    const binding = this.mutations.resolve(intent),
      proof = this.mutations.proof(intent);
    return this.transactions.run(
      {
        admission: proof,
        operationId: command.operation + ':' + command.subjectId,
        locks: commandLocks(binding, command),
      },
      async (scope) => {
        const result = await operation(scope, proof);
        await this.mutations.revalidate(scope, intent);
        return result;
      },
    );
  }
}

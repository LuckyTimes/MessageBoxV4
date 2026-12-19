import { workspaceKind } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import {
  DialogActionCredentials,
  type DialogActionPrincipal,
  type PrivateDeliveryMutationHeaders,
} from './private-delivery-credentials.js';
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
    private readonly credentials: DialogActionCredentials,
  ) {}
  async execute<Result>(
    headers: PrivateDeliveryMutationHeaders,
    command: CommandIdentity,
    operation: (scope: TransactionScope, principal: DialogActionPrincipal) => Promise<Result>,
  ): Promise<Result> {
    if (headers.authorization === undefined && headers.revision === undefined)
      return this.local(headers, command, (scope, proof) =>
        operation(scope, { kind: 'local_cookie', proof }),
      );
    if (command.operation === 'transfer') workspaceKind(headers);
    const proof = await this.credentials.prepare(Object.freeze({ ...headers }));
    return this.transactions.run(
      {
        admission: proof,
        operationId: command.operation + ':' + command.subjectId,
        locks: commandLocks(this.credentials.resolve(proof), command),
      },
      async (scope) => {
        const principal = await this.credentials.principal(scope, proof, command.subjectId);
        const result = await operation(scope, principal);
        await this.credentials.revalidate(scope, proof, command.subjectId);
        return result;
      },
    );
  }
  private async local<Result>(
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

import type { LockPlan } from '#platform/database/transaction-scope';
import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { MessageBoxCallListRequest } from '@app/contracts';
import { CallExecutionDependencies, type CallCommand } from './call-control-ports.js';
import { sameCallOwner, CallDeniedError, type CallRecord } from '../domain/call-control.js';

@Injectable()
export class CallQuery {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly dependencies: CallExecutionDependencies,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    input: MessageBoxCallListRequest,
  ): Promise<
    readonly Readonly<{
      accountId: string;
      calls: readonly CallRecord[];
    }>[]
  > {
    const captured = input.contexts.map((context) => Object.freeze({ ...context }));
    const intent = await this.mutations.prepare(Object.freeze({ ...headers }));
    try {
      if (typeof headers.cookie !== 'string') throw new CallDeniedError();
      const loginSessionHash = createHash('sha256').update(headers.cookie).digest('hex');
      const binding = this.mutations.resolve(intent),
        proof = this.mutations.proof(intent);
      const result = [];
      for (const context of captured) {
        const command = queryCommand(context);
        const calls = await this.transactions.run(
          {
            admission: proof,
            operationId: randomUUID(),
            dbOnlyAttempts: 1,
            locks: queryLocks(binding.tenantId, context),
          },
          async (scope) => {
            await this.mutations.revalidate(scope, intent);
            const authority = await this.dependencies.ports.authority.require(scope, proof, {
              command,
              loginSessionHash,
            });
            const rows = await this.dependencies.ports.store.list(scope, context.account_id);
            return rows.filter(
              (row) =>
                row.subjectId === context.subject_id &&
                row.conversationId === context.conversation_id &&
                sameCallOwner(row.owner, authority.owner),
            );
          },
        );
        result.push(Object.freeze({ accountId: context.account_id, calls }));
      }
      return Object.freeze(result);
    } finally {
      this.mutations.finish(intent);
    }
  }
}

function queryLocks(
  tenantId: string,
  context: Readonly<{ account_id: string; subject_id: string }>,
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: context.account_id,
      mode: 'exclusive',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: context.subject_id,
      mode: 'exclusive',
    },
  ];
}

function queryCommand(context: MessageBoxCallListRequest['contexts'][number]): CallCommand {
  return {
    ...context,
    action: 'prepare',
    direction: 'outgoing',
    expected_revision: 0,
    idempotency_key: 'read-only',
    muted: false,
  };
}

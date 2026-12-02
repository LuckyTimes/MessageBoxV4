import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { AccountGroupPolicyCommand, AccountGroupPolicySnapshot } from '#modules/access';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  TrustedTenantBinding,
  LockMode,
  LockPlan,
} from '#platform/database/transaction-scope';
import { AccountGroupPolicyOperation } from './account-group-policy.operation.js';

function lockPlan(binding: TrustedTenantBinding, accountId: string, mode: LockMode): LockPlan {
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: binding.tenantId,
      resourceId: binding.tenantId,
      mode,
    },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: accountId,
      mode: 'shared',
    },
  ];
}
@Injectable()
export class AccountGroupPolicyQuery {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: AccountGroupPolicyOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    accountId: string,
  ): Promise<AccountGroupPolicySnapshot> {
    const rawHeaders = Object.freeze({ ...headers });
    const target = accountId;
    const proof = await this.cookies.verify(rawHeaders);
    const binding = this.authentication.resolve(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: lockPlan(binding, target, 'shared'),
      },
      (scope) => this.operation.read(scope, proof, target),
    );
  }
}
@Injectable()
export class AccountGroupPolicyHttpUseCase {
  constructor(
    private readonly sessions: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: AccountGroupPolicyOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: AccountGroupPolicyCommand,
    correlationId: string,
  ): Promise<AccountGroupPolicySnapshot> {
    const rawHeaders = Object.freeze({ ...headers });
    const snapshot = Object.freeze({
      accountId: command.accountId,
      expectedAccessConfigVersion: command.expectedAccessConfigVersion,
      groupIds: Object.freeze([...command.groupIds]),
    });
    const correlation = correlationId;
    const intent = await this.sessions.prepare(rawHeaders);
    try {
      const proof = this.sessions.proof(intent);
      const binding = this.sessions.resolve(intent);
      return await this.transactions.run(
        {
          admission: proof,
          operationId: randomUUID(),
          locks: lockPlan(binding, snapshot.accountId, 'exclusive'),
        },
        async (scope) => {
          const result = await this.operation.change(scope, proof, {
            command: snapshot,
            binding,
            correlationId: correlation,
          });
          await this.sessions.revalidate(scope, intent);
          return result;
        },
      );
    } finally {
      this.sessions.finish(intent);
    }
  }
}

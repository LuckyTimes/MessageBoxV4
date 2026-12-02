import { Injectable } from '@nestjs/common';
import {
  LocalMutationSessionFacade,
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
  type LocalCookieHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type {
  TransactionScope,
  TrustedTenantBinding,
  LockPlan,
} from '#platform/database/transaction-scope';

export interface DeliveryScopeContext {
  readonly scope: TransactionScope;
  readonly proof: unknown;
  readonly binding: TrustedTenantBinding;
}
export interface DeliveryScopePlan {
  readonly operationId: string;
  readonly locks: (binding: TrustedTenantBinding) => LockPlan;
}
@Injectable()
export class DeliveryMutationScope {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async run<T>(
    headers: LocalMutationHeaders,
    plan: DeliveryScopePlan,
    work: (context: DeliveryScopeContext) => Promise<T>,
  ): Promise<T> {
    const intent = await this.mutations.prepare(headers);
    try {
      const binding = this.mutations.resolve(intent),
        proof = this.mutations.proof(intent);
      return await this.transactions.run(
        {
          admission: proof,
          operationId: plan.operationId,
          locks: plan.locks(binding),
          dbOnlyAttempts: 1,
        },
        async (scope) => {
          const result = await work({ scope, proof, binding });
          await this.mutations.revalidate(scope, intent);
          return result;
        },
      );
    } finally {
      this.mutations.finish(intent);
    }
  }
}
@Injectable()
export class DeliveryReadScope {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async run<T>(
    headers: LocalCookieHeaders,
    plan: DeliveryScopePlan,
    work: (context: DeliveryScopeContext) => Promise<T>,
  ): Promise<T> {
    const proof = await this.cookies.verify(headers);
    const binding = this.authentication.resolve(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: plan.operationId,
        locks: plan.locks(binding),
        dbOnlyAttempts: 1,
      },
      (scope) => work({ scope, proof, binding }),
    );
  }
}

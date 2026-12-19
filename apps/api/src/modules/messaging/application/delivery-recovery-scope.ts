import {
  PrivateDeliveryCredentials,
  type PrivateDeliveryHeaders,
  type PrivateDeliveryMutationHeaders,
} from './private-delivery-credentials.js';
import { Injectable } from '@nestjs/common';
import { LocalCookieAuthenticationFacade, LocalAuthenticationFacade } from '#modules/identity';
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
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly transactions: TransactionRunner,
  ) {}
  async run<T>(
    headers: PrivateDeliveryMutationHeaders,
    plan: DeliveryScopePlan,
    work: (context: DeliveryScopeContext) => Promise<T>,
  ): Promise<T> {
    return this.credentials.mutate(headers, async (session) => {
      const { binding, proof } = session;
      return await this.transactions.run(
        {
          admission: proof,
          operationId: plan.operationId,
          locks: plan.locks(binding),
          dbOnlyAttempts: 1,
        },
        async (scope) => {
          const result = await work({ scope, proof, binding });
          await session.revalidate(scope);
          return result;
        },
      );
    });
  }
}
@Injectable()
export class DeliveryReadScope {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly transactions: TransactionRunner,
  ) {}
  async run<T>(
    headers: PrivateDeliveryHeaders,
    plan: DeliveryScopePlan,
    work: (context: DeliveryScopeContext) => Promise<T>,
  ): Promise<T> {
    const integration = await this.credentials.integration(headers, false);
    const proof = integration?.proof ?? (await this.cookies.verify(headers));
    const binding = integration?.binding ?? this.authentication.resolve(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: plan.operationId,
        locks: plan.locks(binding),
        dbOnlyAttempts: 1,
      },
      async (scope) => {
        await integration?.revalidate(scope);
        const result = await work({ scope, proof, binding });
        await integration?.revalidate(scope);
        return result;
      },
    );
  }
}

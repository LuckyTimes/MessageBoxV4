import { Injectable } from '@nestjs/common';
import type { MessageBoxPrivateProviderReadResponse } from '@app/contracts';
import { ProviderReceiptAuthority, type ProviderReceiptRequest } from '#modules/connections';
import { ProviderReceiptsFacade } from '#modules/messaging';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';

@Injectable()
export class ProviderReceiptIngress {
  constructor(
    private readonly authority: ProviderReceiptAuthority,
    private readonly receipts: ProviderReceiptsFacade,
    private readonly transactions: TransactionRunner,
  ) {}
  async execute(request: ProviderReceiptRequest): Promise<MessageBoxPrivateProviderReadResponse> {
    const proof = this.authority.authenticate(request);
    const plan = this.authority.plan(proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: plan.operationId,
        locks: plan.locks,
        dbOnlyAttempts: 1,
      },
      async (scope) => {
        if (plan.operationId === 'provider-receipt:scope') {
          const current = await this.receipts.metadata(scope, proof);
          return {
            operation: 'scope',
            route_epoch: String(current.epoch),
            blocked: current.blocked,
          };
        }
        if (plan.operationId !== 'provider-receipt:receipt') throw new DatabaseUnavailableError();
        const result = await this.receipts.observe(scope, proof);
        return { operation: 'receipt', advanced: result.advanced };
      },
    );
  }
}

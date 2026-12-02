import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { AccessContextUnavailableError, maxCurrentAccessAccountIds } from './access-policy.js';
import {
  SendAccountFactsRegistration,
  type SendAccountFactsProducer,
  type SendAccountFactsRequest,
  type CurrentSendAccountFlags,
} from './send-eligibility.facade.js';
@Injectable()
export class SendAccountFactsRegistry extends SendAccountFactsRegistration {
  private findOwner: SendAccountFactsProducer['find'] | null = null;
  registerProducer(producer: SendAccountFactsProducer): void {
    if (this.findOwner !== null || typeof producer.find !== 'function')
      throw new AccessContextUnavailableError();
    this.findOwner = producer.find.bind(producer);
  }
  async find(
    scope: TransactionScope,
    input: SendAccountFactsRequest,
  ): Promise<readonly CurrentSendAccountFlags[]> {
    const accountIds = Object.freeze([...input.accountIds]);
    const read = this.findOwner;
    if (
      !read ||
      accountIds.length > maxCurrentAccessAccountIds ||
      new Set(accountIds).size !== accountIds.length ||
      accountIds.some((id) => !id)
    )
      throw new AccessContextUnavailableError();
    try {
      const result = await read(scope, Object.freeze({ accountIds }));
      const seen = new Set<string>();
      const rows = result.map((row) => {
        if (
          row.tenantId !== scope.tenantId ||
          !accountIds.includes(row.accountId) ||
          seen.has(row.accountId) ||
          typeof row.enabled !== 'boolean' ||
          typeof row.archived !== 'boolean' ||
          (row.nativeConnected !== null && typeof row.nativeConnected !== 'boolean')
        )
          throw new AccessContextUnavailableError();
        seen.add(row.accountId);
        return Object.freeze({
          tenantId: row.tenantId,
          accountId: row.accountId,
          enabled: row.enabled,
          archived: row.archived,
          nativeConnected: row.nativeConnected,
        });
      });
      return Object.freeze(rows);
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new AccessContextUnavailableError();
    }
  }
}

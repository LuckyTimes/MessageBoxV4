import { resolveWorkspaceRead } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  ListContactsOperation,
  type ContactListQuery,
  type ContactListResult,
} from './list-contacts.operation.js';

@Injectable()
export class ListContactsUseCase {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: ListContactsOperation,
  ) {}

  execute(proof: unknown, query: ContactListQuery): Promise<ContactListResult> {
    const { read, tenantId } = resolveWorkspaceRead(proof, this.authentication);
    const input = Object.freeze({ ...query });
    return this.transactions.run(
      {
        admission: read.proof,
        operationId: 'contacts:list',
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.operation.execute(scope, proof, input),
    );
  }
}

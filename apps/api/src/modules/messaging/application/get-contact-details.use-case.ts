import { resolveWorkspaceRead } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { ReadContactDetailsOperation } from './read-contact-details.operation.js';
import {
  canonicalContactDetailsId,
  ContactDetailsUnavailableError,
  type ContactDetailsSnapshot,
} from './contact-details.js';

@Injectable()
export class GetContactDetailsUseCase {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly details: ReadContactDetailsOperation,
  ) {}
  execute(proof: unknown, contactId: string): Promise<ContactDetailsSnapshot> {
    const id = canonicalContactDetailsId(contactId);
    const { read, tenantId } = resolveWorkspaceRead(proof, this.authentication);
    return this.transactions.run(
      {
        admission: read.proof,
        operationId: 'contacts:details',
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
          { rank: 30, namespace: 'messaging-subject', tenantId, resourceId: id, mode: 'shared' },
        ],
      },
      async (scope) => {
        const result = await this.details.execute(scope, proof, id);
        if (result === null) throw new ContactDetailsUnavailableError();
        return result;
      },
    );
  }
}

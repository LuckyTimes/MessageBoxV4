import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  SessionStateReader,
  SessionResourceUnavailableError,
  type SessionState,
} from './session-state.facade.js';

@Injectable()
export class GetSessionStateUseCase {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly states: SessionStateReader,
  ) {}
  execute(proof: unknown, subjectId: string): Promise<SessionState> {
    const id = subjectId.toLowerCase();
    const binding = this.authentication.resolve(proof);
    const tenantId = binding.tenantId;
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'session:read',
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
        const result = await this.states.findCurrent(scope, proof, id);
        if (result === null) throw new SessionResourceUnavailableError();
        return result;
      },
    );
  }
}

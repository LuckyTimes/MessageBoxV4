import { Injectable } from '@nestjs/common';
import { LocalOriginalSessionFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  outgoingLocks,
  type OutgoingExecution,
  type AuthenticatedOutgoingExecution,
} from './outgoing-command-planning.js';

/** Capture and intent writes share a live checkout; only awaited COMMIT returns the result. */
@Injectable()
export class OutgoingOriginTransaction {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly originals: LocalOriginalSessionFacade,
  ) {}
  run<T>(
    proof: unknown,
    planned: OutgoingExecution,
    work: (scope: TransactionScope, input: AuthenticatedOutgoingExecution) => Promise<T>,
  ): Promise<T> {
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'outgoing:' + planned.result.intentId,
        locks: outgoingLocks(planned),
        dbOnlyAttempts: 1,
      },
      async (scope) => {
        const originalSessionReference = await this.originals.capture(scope, proof);
        return work(scope, Object.freeze({ ...planned, originalSessionReference }));
      },
    );
  }
}

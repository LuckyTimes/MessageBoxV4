import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import type { DeleteCatalogGroup } from '#modules/access';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DeleteGroupOperation } from './delete-group.operation.js';
@Injectable()
export class DeleteGroupUseCase {
  constructor(
    private readonly sessions: LocalMutationSessionFacade,
    private readonly runner: TransactionRunner,
    private readonly operation: DeleteGroupOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    command: DeleteCatalogGroup,
    correlationId: string,
  ): Promise<void> {
    const originalHeaders = Object.freeze({ ...headers });
    const snapshot = Object.freeze({ ...command });
    const correlation = correlationId;
    const intent = await this.sessions.prepare(originalHeaders);
    try {
      const proof = this.sessions.proof(intent);
      const binding = this.sessions.resolve(intent);
      await this.runner.run(
        {
          admission: proof,
          operationId: randomUUID(),
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId: binding.tenantId,
              resourceId: binding.tenantId,
              mode: 'exclusive',
            },
          ],
        },
        async (scope) => {
          await this.operation.execute(scope, proof, {
            command: snapshot,
            binding,
            correlationId: correlation,
          });
          await this.sessions.revalidate(scope, intent);
        },
      );
    } finally {
      this.sessions.finish(intent);
    }
  }
}

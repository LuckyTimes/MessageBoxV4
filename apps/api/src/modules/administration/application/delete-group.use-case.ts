import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { prepareAdminMutation } from './cabinet-credentials.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import type { DeleteCatalogGroup } from '#modules/access';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DeleteGroupOperation } from './delete-group.operation.js';
@Injectable()
export class DeleteGroupUseCase {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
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
    const session = await prepareAdminMutation(
      originalHeaders, this.sessions, this.cabinet, this.config,
    );
    try {
      const { proof, binding, credential } = session;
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
          await this.operation.execute(scope, credential, {
            command: snapshot,
            binding,
            correlationId: correlation,
          });
          await session.revalidate(scope);
        },
      );
    } finally {
      session.finish();
    }
  }
}

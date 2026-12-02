import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  type LocalCookieHeaders,
  type MembershipDirectoryQuery,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  TenantAdminOverviewOperation,
  type TenantAdminOverviewResult,
} from './tenant-admin-overview.operation.js';

@Injectable()
export class TenantAdminOverviewUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly overview: TenantAdminOverviewOperation,
  ) {}
  async execute(
    headers: LocalCookieHeaders,
    query: MembershipDirectoryQuery,
  ): Promise<TenantAdminOverviewResult> {
    const input = Object.freeze({ ...query });
    const proof = await this.cookies.verify(headers);
    const binding = this.authentication.resolve(proof);
    const result = await this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
        ],
      },
      (scope) => this.overview.execute(scope, proof, input),
    );
    return result;
  }
}

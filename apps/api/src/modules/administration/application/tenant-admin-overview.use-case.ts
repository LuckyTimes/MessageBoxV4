import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { randomUUID } from 'node:crypto';
import { Injectable, Inject } from '@nestjs/common';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  type MembershipDirectoryQuery,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  TenantAdminOverviewOperation,
  type TenantAdminOverviewResult,
} from './tenant-admin-overview.operation.js';

import { adminRead, type AdminReadHeaders } from './cabinet-credentials.js';
export {
  adminRead,
  adminReadHeaders,
  CabinetAdminDenied,
  type AdminReadHeaders,
} from './cabinet-credentials.js';

@Injectable()
export class TenantAdminOverviewUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly overview: TenantAdminOverviewOperation,
  ) {}
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  async execute(
    headers: AdminReadHeaders,
    query: MembershipDirectoryQuery,
  ): Promise<TenantAdminOverviewResult> {
    const input = Object.freeze({ ...query });
    const full =
      headers.authorization === undefined
        ? null
        : await adminRead(headers, this.cabinet, this.config);
    const proof = full?.proof ?? (await this.cookies.verify(headers));
    const binding = full?.binding ?? this.authentication.resolve(proof);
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
      (scope) => this.overview.execute(scope, proof, input, full?.kind),
    );
    return result;
  }
}

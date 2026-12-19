import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { adminRead } from './cabinet-credentials.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  type LocalCookieHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  ListTenantAuditOperation,
  type TenantAuditQuery,
  type TenantAuditResult,
} from './list-tenant-audit.operation.js';

@Injectable()
export class ListTenantAuditUseCase {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly operation: ListTenantAuditOperation,
  ) {}
  async execute(headers: LocalCookieHeaders, query: TenantAuditQuery): Promise<TenantAuditResult> {
    const input = Object.freeze({ ...query });
    const full = headers.authorization === undefined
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
      (scope) => this.operation.execute(scope, full ?? proof, input),
    );
    return result;
  }
}

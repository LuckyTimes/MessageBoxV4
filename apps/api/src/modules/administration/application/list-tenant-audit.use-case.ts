import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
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
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly runner: TransactionRunner,
    private readonly operation: ListTenantAuditOperation,
  ) {}
  async execute(headers: LocalCookieHeaders, query: TenantAuditQuery): Promise<TenantAuditResult> {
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
      (scope) => this.operation.execute(scope, proof, input),
    );
    return result;
  }
}

import { CabinetRequestFacade, CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AuditAccountLogWriter } from '#modules/audit';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';

import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import { telegramCompanyLock } from './telegram-company-settings.js';

export type ProviderAuthLogCode = 'connector_unavailable' | 'operation_rejected';

function accountLocks(tenantId: string, accountId: string, mode: 'shared' | 'exclusive'): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    { rank: 20, namespace: 'connections-account', tenantId, resourceId: accountId, mode },
  ];
}

@Injectable()
export class ProviderAuthScope {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly accountLogs: AuditAccountLogWriter,
  ) {}
  async prepare(
    headers: LocalMutationHeaders,
    mutation: boolean,
    signal: AbortSignal,
  ): Promise<object> {
    if (headers.authorization !== undefined) {
      const token = CabinetRequestFacade.bearer(headers, this.config?.localAuthPublicOrigin, mutation);
      if (!this.cabinet) throw new ProviderAccountUnavailableError();
      return this.cabinet.bearerProof(token);
    }
    return mutation
      ? this.cookies.verifyMutation(headers, signal)
      : this.cookies.verify(headers, signal);
  }
  private binding(proof: object) {
    return this.cabinet?.owns(proof)
      ? this.cabinet.resolve(proof)
      : this.authentication.resolve(proof);
  }
  run<T>(
    input: Readonly<{
      proof: object;
      accountId: string;
      signal: AbortSignal;
      companyStart?: boolean;
    }>,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    const binding = this.binding(input.proof);
    return this.transactions.run(
      {
        admission: input.proof,
        operationId: randomUUID(),
        signal: input.signal,
        locks: [
          ...accountLocks(binding.tenantId, input.accountId, 'exclusive'),
          ...(input.companyStart ? [telegramCompanyLock(binding.tenantId, 'shared')] : []),
        ],
      },
      work,
    );
  }

  async recordFailure(
    proof: object,
    accountId: string,
    code: ProviderAuthLogCode,
    checkAccount: (scope: TransactionScope) => Promise<void>,
  ): Promise<void> {
    try {
      const binding = this.binding(proof);
      await this.transactions.run(
        {
          admission: proof,
          operationId: randomUUID(),
          timeoutMs: 250,
          locks: [
            ...accountLocks(binding.tenantId, accountId, 'shared'),
            {
              rank: 20,
              namespace: 'account',
              tenantId: binding.tenantId,
              resourceId: accountId,
              mode: 'exclusive',
            },
          ],
        },
        async (scope) => {
          await checkAccount(scope);
          await this.accountLogs.stage(scope, binding, {
            accountId,
            operation: 'auth_command',
            direction: 'system',
            outcome: 'error',
            level: 'error',
            code,
            httpStatus: null,
            dedupe: null,
            throttle: true,
          });
        },
      );
    } catch {
      // The business transaction has ended. Its result has precedence over diagnostics.
    }
  }
}

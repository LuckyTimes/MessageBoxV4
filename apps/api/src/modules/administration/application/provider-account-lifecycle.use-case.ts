import { adminRead, type AdminReadHeaders } from './cabinet-credentials.js';
import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConnectionFacade, type AccountMutation, type ProviderAccount } from '#modules/connections';
import { AccountLifecycleFacade } from '#modules/messaging';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';

@Injectable()
export class ProviderAccountLifecycleOperation {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly messaging: AccountLifecycleFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    command: Readonly<{ id: string; mutation: AccountMutation }>,
  ): Promise<ProviderAccount> {
    const result = await this.accounts.change(scope, proof, command.id, command.mutation);
    if (result.stopReason) await this.messaging.cancelQueued(scope, proof, command.id);
    return result.account;
  }
}
@Injectable()
export class ProviderAccountLifecycleUseCase {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: ProviderAccountLifecycleOperation,
  ) {}
  async execute(
    headers: LocalMutationHeaders & AdminReadHeaders,
    input: Readonly<{ id: string; mutation: AccountMutation }>,
  ): Promise<ProviderAccount> {
    const command = Object.freeze({ id: input.id, mutation: Object.freeze({ ...input.mutation }) });
    const full = headers.authorization === undefined
      ? null
      : await adminRead(headers, this.cabinet, this.config, true);
    const proof = full?.proof ?? await this.cookies.verifyMutation(headers);
    const binding = full?.binding ?? this.authentication.resolve(proof);
    return this.transactions.run(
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
          {
            rank: 20,
            namespace: 'connections-account',
            tenantId: binding.tenantId,
            resourceId: command.id,
            mode: 'exclusive',
          },
        ],
      },
      (scope) => this.operation.execute(scope, proof, command),
    );
  }
}

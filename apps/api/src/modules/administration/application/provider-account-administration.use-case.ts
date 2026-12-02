import { AccessInitializationFacade } from '#modules/access';
import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { MessageBoxProviderAccountResponse } from '@app/contracts';
import {
  ConnectionFacade,
  ProviderAccountLifecycleFacade,
  type ProviderAccount,
} from '#modules/connections';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';

type Command =
  | Readonly<{ operation: 'catalog'; limit: number; after?: string }>
  | Readonly<{ operation: 'read'; id: string }>
  | Readonly<{ operation: 'create'; provider: 'telegram' | 'whatsapp' | 'max'; name: string }>
  | Readonly<{ operation: 'rename'; id: string; name: string; expectedVersion: number }>;
export type AccountAdministrationResult =
  | Readonly<{ operation: 'catalog'; accounts: readonly MessageBoxProviderAccountResponse[] }>
  | Readonly<{ operation: 'account'; account: MessageBoxProviderAccountResponse }>;

export function projectProviderAccount(
  account: ProviderAccount,
): MessageBoxProviderAccountResponse {
  return {
    id: account.id,
    provider: account.provider,
    name: account.name,
    enabled: account.enabled,
    archived: account.archived,
    configVersion: account.configVersion,
    accountGeneration: account.accountGeneration,
    resourceRevision: account.resourceRevision,
    connected: account.nativeConnected,
    readiness:
      !account.enabled || account.archived
        ? 'disabled'
        : account.nativeBinding
          ? 'unknown'
          : 'unbound',
  };
}
@Injectable()
export class ProviderAccountAdministrationQueries {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly lifecycle: ProviderAccountLifecycleFacade,
    private readonly initialization: AccessInitializationFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ command: Command; id: string }>,
  ): Promise<AccountAdministrationResult> {
    const { command, id } = input;
    if (command.operation === 'catalog') {
      const accounts = await this.accounts.catalog(scope, proof, command);
      return { operation: 'catalog', accounts: accounts.map(projectProviderAccount) };
    }
    if (command.operation === 'create') {
      const account = await this.accounts.create(scope, proof, {
        id,
        provider: command.provider,
        name: command.name,
      });
      await this.initialization.initializeAccount(scope, proof, account.id);
      return { operation: 'account', account: projectProviderAccount(account) };
    }
    if (command.operation === 'rename') {
      const result = await this.accounts.change(scope, proof, id, {
        kind: 'rename',
        name: command.name,
        expectedVersion: command.expectedVersion,
      });
      return { operation: 'account', account: projectProviderAccount(result.account) };
    }
    const account = await this.accounts.findAdministration(scope, proof, id);
    if (!account) throw new NotFoundException();
    const stop = await this.lifecycle.status(scope, proof, id);
    return { operation: 'account', account: { ...projectProviderAccount(account), stop } };
  }
}

@Injectable()
export class ProviderAccountAdministrationUseCase {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly queries: ProviderAccountAdministrationQueries,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    input: Command,
  ): Promise<AccountAdministrationResult> {
    const command = Object.freeze({ ...input });
    const read = command.operation === 'catalog' || command.operation === 'read';
    const proof = read
      ? await this.cookies.verify(headers)
      : await this.cookies.verifyMutation(headers);
    const binding = this.authentication.resolve(proof);
    const id = 'id' in command ? command.id : randomUUID();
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
          ...(command.operation === 'catalog'
            ? []
            : [
                {
                  rank: 20 as const,
                  namespace: 'connections-account',
                  tenantId: binding.tenantId,
                  resourceId: id,
                  mode: 'exclusive' as const,
                },
              ]),
        ],
      },
      (scope) => this.queries.execute(scope, proof, { command, id }),
    );
  }
}

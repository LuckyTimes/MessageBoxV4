import { CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import {
  CabinetAdminDenied,
  adminRead,
  type AdminReadHeaders,
} from './tenant-admin-overview.use-case.js';
import { AccessFacade, AccessInitializationFacade } from '#modules/access';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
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
type Catalog = Extract<Command, { operation: 'catalog' }>;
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
    private readonly access: AccessFacade,
  ) {}
  async catalog(
    scope: TransactionScope,
    proof: unknown,
    command: Catalog,
    kind: 'local_cookie' | 'full_iframe',
  ): Promise<() => AccountAdministrationResult> {
    const rows =
      kind === 'local_cookie'
        ? await this.accounts.catalog(scope, proof, command)
        : await this.cabinetCatalog(scope, proof, command);
    // Keep owning records private. Only construct public DTOs after commit.
    return () => ({ operation: 'catalog', accounts: rows.map(projectProviderAccount) });
  }

  private async cabinetCatalog(scope: TransactionScope, proof: unknown, command: Catalog) {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'full_iframe', proof });
    const authorize = async () => {
      if ((await this.access.currentProjection(scope, context)).role !== 'tenant_admin')
        throw new CabinetAdminDenied();
    };
    await authorize();
    const rows = await this.accounts.catalogForResolve(scope, command);
    await authorize();
    return rows;
  }

  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ command: Exclude<Command, Catalog>; id: string }>,
  ): Promise<AccountAdministrationResult> {
    const { command, id } = input;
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
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  async execute(
    headers: LocalMutationHeaders & AdminReadHeaders,
    input: Command,
  ): Promise<AccountAdministrationResult> {
    const command = Object.freeze({ ...input });
    const read = isRead(command);
    const full =
      headers.authorization !== undefined
        ? await adminRead(headers, this.cabinet, this.config, !read)
        : null;
    const proof =
      full?.proof ??
      (read ? await this.cookies.verify(headers) : await this.cookies.verifyMutation(headers));
    const binding = full?.binding ?? this.authentication.resolve(proof);
    const { tenantId } = binding;
    // Both catalog methods and the stop-intent repository require the
    // exclusive authority fence. Reads by id and writes also lock the account.
    const authority = {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    } as const;
    const request = { admission: proof, operationId: randomUUID() };
    if (command.operation === 'catalog') {
      const project = await this.transactions.run({ ...request, locks: [authority] }, (scope) =>
        this.queries.catalog(scope, proof, command, full?.kind ?? 'local_cookie'),
      );
      return project();
    }
    const id = 'id' in command ? command.id : randomUUID();
    return this.transactions.run(
      {
        ...request,
        locks: [
          authority,
          { rank: 20, namespace: 'connections-account', tenantId, resourceId: id, mode: 'exclusive' },
        ],
      },
      (scope) => this.queries.execute(scope, proof, { command, id }),
    );
  }
}

function isRead(command: Command) {
  return command.operation === 'catalog' || command.operation === 'read';
}

import type { CabinetRequestHeaders as Headers } from '#modules/integrations';
import { runAccountRead, type AccountReadPorts } from './read-provider-capabilities.use-case.js';
import {
  MessageBoxUuid,
  type MessageBoxProviderAccountHealthWithHistoryResponse,
  type MessageBoxProviderAccountHistory,
  type MessageBoxProviderCapabilitiesResponse,
} from '@app/contracts';
import type { AccessFacade, CheckedAdministrationFacts } from '#modules/access';
import type { AuditReadTuple } from '#modules/audit';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ConnectorDiagnosticsUnavailableError,
  type ConnectorLogEntry,
  type ConnectorLogFilter,
  type ConnectorRuntimeHealth,
  type ConnectorRuntimeReadiness,
} from '../domain/connector-operations.js';
import {
  ProviderAccountUnavailableError,
  type ProviderAccount,
} from '../domain/provider-accounts.js';
import type { ConnectionFacade } from './provider-accounts.js';
import type { ProviderCapabilitiesFacade } from './provider-contract.js';

type LogQuery = Readonly<{ level: ConnectorLogFilter; cursor?: string }>;
type LogSelection = Readonly<{
  accountId: string;
  level: ConnectorLogFilter;
  after?: AuditReadTuple;
}>;
type LogSlice = Readonly<{ items: readonly ConnectorLogEntry[]; next: AuditReadTuple | null }>;
type LogPage = Readonly<{ items: readonly ConnectorLogEntry[]; nextCursor: string | null }>;
type LogContinuation = Readonly<{ after: AuditReadTuple; expiresAt: number }>;
type ConnectorHealthStatus = Readonly<{
  accountId: string;
  provider: ProviderAccount['provider'];
  connected: boolean | null;
  runtimeReadiness: ConnectorRuntimeReadiness;
}>;
type ConnectorHealth = ConnectorHealthStatus &
  Readonly<{ capabilities: MessageBoxProviderCapabilitiesResponse }>;

export type AccountHistoryDiagnosticAccount = Pick<
  ProviderAccount,
  'id' | 'provider' | 'enabled' | 'accountGeneration' | 'configVersion' | 'resourceRevision'
>;

type ReadAccountHistory = (
  scope: TransactionScope,
  account: AccountHistoryDiagnosticAccount,
) => Promise<MessageBoxProviderAccountHistory>;

export abstract class AccountHistoryDiagnosticsRegistration {
  abstract register(reader: ReadAccountHistory): void;
}

export class RegisteredAccountHistoryDiagnostics extends AccountHistoryDiagnosticsRegistration {
  private reader: ReadAccountHistory | undefined;

  register(reader: ReadAccountHistory): void {
    if (this.reader) throw new ConnectorDiagnosticsUnavailableError();
    this.reader = reader;
  }

  read(
    scope: TransactionScope,
    account: AccountHistoryDiagnosticAccount,
  ): Promise<MessageBoxProviderAccountHistory> {
    if (!this.reader) throw new ConnectorDiagnosticsUnavailableError();
    return this.reader(scope, account);
  }
}

export abstract class ConnectorLogJournal {
  abstract read(scope: TransactionScope, selection: LogSelection): Promise<LogSlice>;
}

export abstract class ConnectorLogCursor {
  abstract open(context: string, token: string): LogContinuation;
  abstract seal(context: string, after: AuditReadTuple, previous?: LogContinuation): string;
  abstract requireCurrent(continuation: LogContinuation): void;
}

function logContext(
  authority: CheckedAdministrationFacts,
  account: ProviderAccount,
  level: ConnectorLogFilter,
  sessionId?: string,
): string {
  return JSON.stringify([
    authority.tenantId,
    authority.actorUserId,
    authority.lifecycleRevision,
    authority.membershipRevision.toString(),
    authority.credentialRevision.toString(),
    authority.authRevision.toString(),
    authority.accessRevision,
    authority.configVersion,
    account.id,
    account.provider,
    account.configVersion,
    account.accountGeneration,
    account.resourceRevision,
    account.nativeBinding?.companyId,
    level,
    ...(sessionId ? ['full_iframe', sessionId] : []),
  ]);
}

function parseAccountId(value: string): string {
  const id = MessageBoxUuid.safeParse(value);
  if (!id.success) throw new ProviderAccountUnavailableError();
  return id.data.toLowerCase();
}

function requireActive(signal: AbortSignal): void {
  if (signal.aborted) throw new ConnectorDiagnosticsUnavailableError();
}

type HealthRead = Readonly<{
  status: ConnectorHealthStatus;
  scope: TransactionScope;
  fresh: object;
  observation: object;
  account: ProviderAccount;
}>;

type ReadPorts = AccountReadPorts & Readonly<{
  accounts: Pick<ConnectionFacade, 'findAdministration'>;
  capabilities: Pick<
    ProviderCapabilitiesFacade,
    'open' | 'observe' | 'refresh' | 'project' | 'revalidate'
  >;
  access: Pick<
    AccessFacade,
    'resolveCurrentContext' | 'authorizeAdministration' | 'revalidateAdministration'
  >;
  runtime: ConnectorRuntimeHealth;
  history?: Pick<RegisteredAccountHistoryDiagnostics, 'read'>;
  journal: ConnectorLogJournal;
  cursors: ConnectorLogCursor;
}>;

export class ReadConnectorOperations {
  constructor(private readonly ports: ReadPorts) {}

  health(headers: Headers, value: string, signal: AbortSignal): Promise<ConnectorHealth> {
    return this.readHealth(
      headers,
      value,
      signal,
      async ({ status, scope, fresh, observation }) => ({
        ...status,
        capabilities: await this.ports.capabilities.project(scope, fresh, observation),
      }),
    );
  }

  healthStatus(
    headers: Headers,
    value: string,
    signal: AbortSignal,
  ): Promise<ConnectorHealthStatus> {
    return this.readHealth(headers, value, signal, ({ status }) => status);
  }

  healthWithHistory(
    headers: Headers,
    value: string,
    signal: AbortSignal,
  ): Promise<MessageBoxProviderAccountHealthWithHistoryResponse> {
    return this.readHealth(headers, value, signal, async ({ status, scope, fresh, account }) => {
      const { id, provider, enabled, accountGeneration, configVersion, resourceRevision } = account;
      const reader = this.ports.history;
      if (!reader) throw new ConnectorDiagnosticsUnavailableError();
      const history = await reader.read(scope, {
        id,
        provider,
        enabled,
        accountGeneration,
        configVersion,
        resourceRevision,
      });
      await this.ports.capabilities.revalidate(scope, fresh);
      return { ...status, history };
    });
  }

  private async readHealth<T>(
    headers: Headers,
    value: string,
    signal: AbortSignal,
    project: (read: HealthRead) => T | Promise<T>,
  ): Promise<T> {
    const accountId = parseAccountId(value);
    const credential = Object.freeze({ ...headers });
    const before = await this.run(credential, accountId, signal, async (scope, proof) => {
      const handle = await this.ports.capabilities.open(scope, proof, accountId);
      const account = await this.account(scope, proof, accountId);
      return { handle, account };
    });
    requireActive(signal);
    const [observation, runtimeReadiness] = await Promise.all([
      this.ports.capabilities.observe(before.handle, signal),
      this.ports.runtime.read(before.account, signal),
    ]);
    return this.run(credential, accountId, signal, async (scope, proof) => {
      const fresh = await this.ports.capabilities.refresh(scope, proof, before.handle);
      const status = {
        accountId,
        provider: before.account.provider,
        connected: before.account.nativeConnected,
        runtimeReadiness,
      };
      const result = await project({ status, scope, fresh, observation, account: before.account });
      requireActive(signal);
      return result;
    });
  }

  async logs(
    headers: Headers,
    value: string,
    query: LogQuery,
    signal: AbortSignal,
  ): Promise<LogPage> {
    const accountId = parseAccountId(value);
    const { level, cursor } = query;
    return this.run(headers, accountId, signal, async (scope, proof) => {
      const access = this.ports.access;
      const session = this.ports.cabinet?.owns(proof)
        ? await this.ports.cabinet.requireSession(scope, proof)
        : null;
      const sessionId = session?.id;
      const kind = session ? 'full_iframe' : 'local_cookie';
      const context = await access.resolveCurrentContext(scope, { kind, proof });
      const permission = await access.authorizeAdministration(scope, context, {
        operation: 'audit_read',
        targetUserIds: [],
      });
      const account = await this.account(scope, proof, accountId);
      const binding = logContext(
        await access.revalidateAdministration(scope, permission),
        account,
        level,
        sessionId,
      );
      const continuation =
        cursor === undefined ? undefined : this.ports.cursors.open(binding, cursor);
      const page = await this.ports.journal.read(scope, {
        accountId,
        level,
        ...(continuation ? { after: continuation.after } : {}),
      });
      const current = await this.account(scope, proof, accountId);
      const authority = await access.revalidateAdministration(scope, permission);
      requireActive(signal);
      if (binding !== logContext(authority, current, level, sessionId))
        throw new ProviderAccountUnavailableError();
      if (continuation) this.ports.cursors.requireCurrent(continuation);
      return {
        items: page.items,
        nextCursor: page.next ? this.ports.cursors.seal(binding, page.next, continuation) : null,
      };
    });
  }

  private async account(
    scope: TransactionScope,
    proof: object,
    accountId: string,
  ): Promise<ProviderAccount> {
    const account = await this.ports.accounts.findAdministration(scope, proof, accountId);
    if (
      !account ||
      account.archived ||
      account.id !== accountId ||
      account.tenantId !== scope.tenantId
    )
      throw new ProviderAccountUnavailableError();
    return account;
  }

  private async run<T>(
    headers: Headers,
    accountId: string,
    signal: AbortSignal,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    requireActive(signal);
    return runAccountRead(this.ports, { headers, accountId, signal }, work);
  }
}

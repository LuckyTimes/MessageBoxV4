import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import {
  AccessFacade,
  TenantInfrastructureRegistration,
  type InfrastructureProducer,
  type InfrastructureIssuer,
  type InfrastructureFacts,
  type InfrastructureUse,
} from '#modules/access';
import { WorkspaceFacade } from '#modules/workspaces';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  ProviderAccountUnavailableError,
  ProviderAccountAdministrationDeniedError,
  type ProviderAccount,
} from '../domain/provider-accounts.js';

export const capabilityResourceRequest = Object.freeze({
  kind: 'connector-state' as const,
  localId: 'provider-capabilities',
  use: 'read' as const,
});
interface OwnerSnapshot {
  readonly account: ProviderAccount;
  readonly facts: InfrastructureFacts;
  readonly authority: string;
}
export interface CapabilityResourceLease {
  readonly scope: TransactionScope;
  readonly context: object;
  readonly proof: object;
  readonly owner: OwnerSnapshot;
}
interface ResourceEntry {
  readonly context: object;
  readonly accountId: string;
  readonly owner: OwnerSnapshot;
}
function sameOwner(before: OwnerSnapshot, after: OwnerSnapshot): boolean {
  return JSON.stringify(before) === JSON.stringify(after);
}
@Injectable()
export class ProviderAccountResourceReader {
  private readonly cabinetSessions = new WeakMap<object, string>();
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly workspaces: WorkspaceFacade,
    private readonly accounts: ConnectionFacade,
  ) {}
  async context(scope: TransactionScope, admission: unknown, accountId: string): Promise<object> {
    this.binding(scope, accountId);
    const full = this.cabinet?.owns(admission)
      ? await this.cabinet.requireSession(scope, admission)
      : null;
    const context = await this.access.resolveCurrentContext(scope, {
      kind: full ? 'full_iframe' : 'local_cookie',
      proof: admission,
    });
    this.binding(scope, accountId);
    if (full) this.cabinetSessions.set(context, full.id);
    return context;
  }
  async load(scope: TransactionScope, context: object, accountId: string): Promise<OwnerSnapshot> {
    const binding = this.binding(scope, accountId);
    const before = await this.access.currentProjection(scope, context);
    this.binding(scope, accountId);
    if (before.role !== 'tenant_admin') throw new ProviderAccountAdministrationDeniedError();
    const account = await this.accounts.findCurrent(scope, accountId);
    this.binding(scope, accountId);
    if (!account || account.archived) throw new ProviderAccountUnavailableError();
    const workspace = await this.workspaces.requireActive(scope);
    this.binding(scope, accountId);
    const after = await this.access.currentProjection(scope, context);
    this.binding(scope, accountId);
    if (after.role !== 'tenant_admin') throw new ProviderAccountAdministrationDeniedError();
    if (
      JSON.stringify(before) !== JSON.stringify(after) ||
      account.tenantId !== binding.tenantId ||
      workspace.tenantId !== binding.tenantId
    )
      throw new ProviderAccountUnavailableError();
    const sessionId = this.cabinetSessions.get(context);
    return Object.freeze({
      account,
      authority: JSON.stringify({ workspace, access: after }),
      facts: Object.freeze({
        ...capabilityResourceRequest,
        tenantId: binding.tenantId,
        actorUserId: binding.actorId,
        namespaceId: workspace.namespaceId,
        provider: account.provider,
        accountId: account.id,
        accountGeneration: account.accountGeneration,
        configRevision: account.configVersion,
        resourceRevision: account.resourceRevision,
        projectionScope: sessionId
          ? 'full-iframe-tenant-admin-capabilities-v1-' + sessionId
          : 'local-cookie-tenant-admin-capabilities-v1',
      }),
    });
  }
  private binding(scope: TransactionScope, accountId: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    return binding;
  }
}
@Injectable()
export class ProviderAccountResourceProducer implements InfrastructureProducer {
  private issuer: InfrastructureIssuer | undefined;
  private readonly entries = new WeakMap<TransactionScope, Map<string, ResourceEntry>>();
  constructor(
    private readonly reader: ProviderAccountResourceReader,
    registration: TenantInfrastructureRegistration,
  ) {
    registration.registerProducer(this);
  }
  bindIssuer(issuer: InfrastructureIssuer): void {
    if (this.issuer) throw new ProviderAccountUnavailableError();
    this.issuer = issuer;
  }
  async open(
    scope: TransactionScope,
    admission: unknown,
    value: string,
  ): Promise<CapabilityResourceLease> {
    const id = MessageBoxUuid.safeParse(value);
    if (!id.success) throw new ProviderAccountUnavailableError();
    const accountId = id.data.toLowerCase();
    const context = await this.reader.context(scope, admission, accountId);
    const owner = await this.reader.load(scope, context, accountId);
    const issuer = this.issuer;
    if (!issuer) throw new ProviderAccountUnavailableError();
    const entry = Object.freeze({ context, accountId, owner });
    let entries = this.entries.get(scope);
    if (!entries) {
      entries = new Map();
      this.entries.set(scope, entries);
    }
    entries.set(accountId, entry);
    const proof = issuer.issue(scope, accountId, owner.facts);
    return Object.freeze({ scope, context, proof, owner });
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts> {
    const entry = this.entries.get(scope)?.get(reference);
    if (!entry || use !== 'read') throw new ProviderAccountUnavailableError();
    const current = await this.reader.load(scope, entry.context, entry.accountId);
    if (this.entries.get(scope)?.get(reference) !== entry || !sameOwner(entry.owner, current))
      throw new ProviderAccountUnavailableError();
    return current.facts;
  }
}

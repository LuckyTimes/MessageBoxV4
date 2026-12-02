import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  InfrastructureFacts,
  InfrastructureIssuer,
  InfrastructureProducer,
  InfrastructureUse,
  InfrastructureKind,
  InfrastructureRequest,
} from '#modules/access';
import type { ProviderAccountsFixture } from './provider-accounts.js';

interface FixtureGrant {
  readonly context: object;
  readonly accountId: string;
}
export class FixtureInfrastructureOwner implements InfrastructureProducer {
  private issuer: InfrastructureIssuer | undefined;
  private readonly grants = new WeakMap<TransactionScope, FixtureGrant>();
  calls = 0;
  available = true;
  constructor(
    private readonly accounts: ProviderAccountsFixture,
    readonly kind: InfrastructureKind,
    readonly use: InfrastructureUse,
  ) {}
  bindIssuer(issuer: InfrastructureIssuer): void {
    if (this.issuer) throw new Error('Fixture owner already bound');
    this.issuer = issuer;
  }
  async grant(scope: TransactionScope, admission: object, accountId: string): Promise<object> {
    const access = this.accounts.access.services.facade;
    const context = await access.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof: admission,
    });
    this.grants.set(scope, { context, accountId });
    return this.issue(scope);
  }
  async issue(scope: TransactionScope): Promise<object> {
    const grant = this.grants.get(scope);
    if (!grant || !this.issuer) throw new Error('Fixture grant missing');
    const facts = await this.requireCurrent(scope, grant.accountId, this.use);
    return this.issuer.issue(scope, grant.accountId, facts);
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts> {
    this.calls++;
    const grant = this.grants.get(scope);
    if (!this.available || reference !== grant?.accountId || use !== this.use)
      throw new Error('FIXTURE_RESOURCE_DENIED');
    const services = this.accounts.access.services;
    const authority = await services.facade.currentProjection(scope, grant.context);
    const account = await this.accounts.facade.findCurrent(scope, grant.accountId);
    const workspace = await services.workspace.requireActive(scope);
    if (!account?.enabled || account.archived || authority.role !== 'tenant_admin')
      throw new Error('FIXTURE_RESOURCE_DENIED');
    return Object.freeze({
      tenantId: account.tenantId,
      actorUserId: services.runner.assertActive(scope, {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: scope.tenantId,
        resourceId: scope.tenantId,
        mode: 'shared',
      }).actorId,
      namespaceId: workspace.namespaceId,
      provider: account.provider,
      accountId: account.id,
      accountGeneration: account.accountGeneration,
      configRevision: account.configVersion,
      resourceRevision: account.resourceRevision,
      projectionScope: 'fixture-' + this.kind + '-' + this.use,
      kind: this.kind,
      localId: 'provider-capabilities',
      use: this.use,
    });
  }
  request(): InfrastructureRequest {
    return { kind: this.kind, localId: 'provider-capabilities', use: this.use };
  }
}

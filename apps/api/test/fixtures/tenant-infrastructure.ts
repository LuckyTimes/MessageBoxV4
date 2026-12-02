import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import type {
  InfrastructureFacts,
  InfrastructureIssuer,
  InfrastructureProducer,
  InfrastructureUse,
} from '../../src/modules/access/application/tenant-infrastructure.js';
import { CurrentAccessReadFacade } from '../../src/modules/access/infrastructure/access-read-plan.adapter.js';
import { DrizzleCurrentReadAccessFacts } from '../../src/modules/access/infrastructure/current-read-access-facts.js';
import { CurrentTenantInfrastructure } from '../../src/modules/access/infrastructure/tenant-infrastructure-adapter.js';
import { TenantInfrastructureProofs } from '../../src/modules/access/infrastructure/tenant-infrastructure-proof.js';
import { snapshotInfrastructureFacts } from '../../src/modules/access/domain/tenant-infrastructure.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';

type ProviderFacts = Exclude<InfrastructureFacts, { binding: 'subject' }>;
function providerFacts(facts: InfrastructureFacts): ProviderFacts {
  if (facts.binding === 'subject') throw new Error('Expected provider fixture facts');
  return facts;
}
export type InfrastructureScenario = AccessScenario & Readonly<{ accountId: string }>;
type ScopeWork<T> = (scope: TransactionScope, context: object) => Promise<T>;
export class TenantInfrastructureFixture implements InfrastructureProducer {
  readonly observations: object[] = [];
  readonly facade: CurrentTenantInfrastructure;
  readonly contexts: AccessContextResolver;
  private issuer: InfrastructureIssuer | undefined;
  private readonly resources = new Map<string, InfrastructureFacts>();
  private readonly scopeContexts = new WeakMap<TransactionScope, object>();
  private readonly accountId = randomUUID();
  unavailable = false;
  afterCurrent: (() => void) | undefined;
  constructor(readonly access: AccessFixture) {
    const services = access.services;
    this.contexts = new AccessContextResolver(
      services.runner,
      deliveryLocalAuthentication(services.authentication),
      services.identity,
      services.workspace,
    );
    this.facade = this.newFacade();
    this.facade.registerProducer(this);
  }
  newFacade(): CurrentTenantInfrastructure {
    return new CurrentTenantInfrastructure(
      this.contexts,
      new CurrentAccessReadFacade(
        this.contexts,
        new DrizzleCurrentReadAccessFacts(
          this.access.services.runner,
          this.access.services.database,
        ),
      ),
      new TenantInfrastructureProofs(this.access.services.runner),
    );
  }
  bindIssuer(issuer: InfrastructureIssuer): void {
    if (this.issuer) throw new Error('Fixture already bound');
    this.issuer = issuer;
  }
  async seed(): Promise<InfrastructureScenario> {
    const scenario = { ...(await this.access.seed()), accountId: this.accountId };
    this.resources.set(
      scenario.tenantId,
      Object.freeze({
        tenantId: scenario.tenantId,
        actorUserId: scenario.actorId,
        namespaceId: scenario.tenantId,
        provider: 'telegram',
        accountId: scenario.accountId,
        accountGeneration: 1,
        configRevision: 1,
        resourceRevision: 1,
        projectionScope: 'fixture-current-projection-v1',
        kind: 'cache',
        localId: 'same/local/../resource',
        use: 'read',
      }),
    );
    return scenario;
  }
  facts(scenario: InfrastructureScenario): InfrastructureFacts {
    const facts = this.resources.get(scenario.tenantId);
    if (!facts) throw new Error('Missing fixture resource');
    return facts;
  }
  change(scenario: InfrastructureScenario, delta: Partial<ProviderFacts>): void {
    this.resources.set(
      scenario.tenantId,
      snapshotInfrastructureFacts({ ...providerFacts(this.facts(scenario)), ...delta }),
    );
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts> {
    if (this.unavailable) throw new Error('FIXTURE_OWNER_UNAVAILABLE');
    const context = this.scopeContexts.get(scope);
    if (!context) throw new Error('Unknown fixture scope');
    const authority = await this.contexts.current(scope, context, 'shared');
    const facts = this.resources.get(reference);
    if (
      facts?.tenantId !== scope.tenantId ||
      facts.use !== use ||
      facts.actorUserId !== authority.actor.userId
    )
      throw new Error('Fixture owner denies');
    const snapshot = snapshotInfrastructureFacts(facts);
    this.afterCurrent?.();
    this.afterCurrent = undefined;
    return snapshot;
  }
  async issue(
    scope: TransactionScope,
    scenario: InfrastructureScenario,
    delta: Partial<ProviderFacts> = {},
  ): Promise<object> {
    if (!this.issuer) throw new Error('Fixture issuer missing');
    const facts = await this.requireCurrent(scope, scenario.tenantId, this.facts(scenario).use);
    return this.issuer.issue(scope, scenario.tenantId, { ...providerFacts(facts), ...delta });
  }
  async resolve(
    scope: TransactionScope,
    context: object,
    scenario: InfrastructureScenario,
  ): Promise<object> {
    const proof = await this.issue(scope, scenario);
    return this.facade.resolve(scope, context, proof, this.facts(scenario));
  }
  async run<T>(
    scenario: InfrastructureScenario,
    work: ScopeWork<T>,
    locks: 'both' | 'authority' | 'account' = 'both',
  ): Promise<T> {
    const services = this.access.services;
    const proof = await services.authentication.verifyCookie(scenario.cookie);
    return services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: this.locks(scenario, locks),
      },
      async (scope) => {
        const context = await this.bindContext(scope, proof);
        return work(scope, context);
      },
    );
  }
  async bindContext(scope: TransactionScope, proof: unknown): Promise<object> {
    const context = await this.contexts.create(scope, { kind: 'local_cookie', proof });
    this.scopeContexts.set(scope, context);
    return context;
  }
  async withoutAuthority<T>(scenario: InfrastructureScenario, work: ScopeWork<T>): Promise<T> {
    const services = this.access.services;
    const proof = await services.authentication.verifyCookie(scenario.cookie);
    return services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: this.locks(scenario, 'account'),
      },
      (scope) => work(scope, Object.freeze({})),
    );
  }
  private locks(scenario: InfrastructureScenario, mode: 'both' | 'authority' | 'account') {
    const authority = {
      rank: 10 as const,
      namespace: 'tenant-authority',
      tenantId: scenario.tenantId,
      resourceId: scenario.tenantId,
      mode: 'shared' as const,
    };
    const account = {
      rank: 20 as const,
      namespace: 'connections-account',
      tenantId: scenario.tenantId,
      resourceId: scenario.accountId,
      mode: 'shared' as const,
    };
    if (mode === 'authority') return [authority];
    if (mode === 'account') return [account];
    return [authority, account];
  }
  async assertMissingTenantAuthority(): Promise<void> {
    const scenario = await this.seed();
    let callbackEntered = false;
    const result = await this.withoutAuthority(scenario, (scope) => {
      callbackEntered = true;
      return this.issue(scope, scenario);
    }).then(
      () => {
        throw new Error('Missing authority plan was admitted');
      },
      (error: unknown) => z.object({ code: z.string() }).parse(error),
    );
    const observed = z
      .object({
        code: z.literal('TRANSACTION_BUSY'),
        callbackEntered: z.literal(false),
      })
      .parse({ ...result, callbackEntered });
    this.observations.push({
      stage: 'missing_T10_plan_rejected_before_resource_callback',
      ...observed,
    });
  }
  async observeMigrations(): Promise<void> {
    const admitted = z
      .object({
        marker: z.literal('messagebox-synthetic-database-v1'),
        database: z.literal('mb4_synthetic_verify'),
        generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
        generatedBatch: z.string(),
      })
      .parse(
        JSON.parse(
          await readFile(
            new URL(
              '../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json',
              import.meta.url,
            ),
            'utf8',
          ),
        ),
      );
    const result = await this.access.database.admin.query<{ hash: string; createdAt: string }>(
      'SELECT hash,created_at::text AS "createdAt" FROM drizzle.__drizzle_migrations ORDER BY id',
    );
    this.observations.push({ stage: 'applied_migrations', admitted, rows: result.rows });
  }
  private async observeCleanup(): Promise<void> {
    const tables = [
      'identity.local_auth_sessions',
      'identity.change_intent_receipts',
      'identity.change_intents',
      'identity.password_credentials',
      'identity.memberships',
      'identity.users',
      'access.account_groups',
      'access.account_assignment_states',
      'access.user_groups',
      'access.groups',
      'access.user_send_policies',
      'access.authority_revisions',
      'audit.events',
    ];
    const counts: object[] = [];
    const ids = [...this.resources.keys()];
    for (const table of tables) {
      const result = await this.access.database.admin.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [ids],
      );
      counts.push({ table, rows: result.rows[0]?.count });
    }
    const workspaces = await this.access.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM workspaces.workspaces WHERE id=ANY($1::uuid[])',
      [ids],
    );
    counts.push({ table: 'workspaces.workspaces', rows: workspaces.rows[0]?.count });
    this.observations.push({
      stage: 'after_owned_deletes_before_admin_end',
      tenantIds: ids,
      counts,
    });
  }
  async close(): Promise<void> {
    const admin = this.access.database.admin;
    const originalEnd = admin.end.bind(admin);
    admin.end = async (): Promise<void> => {
      await this.observeCleanup();
      await originalEnd();
    };
    try {
      await this.access.close();
    } finally {
      admin.end = originalEnd;
    }
    await writeFile(
      new URL(
        '../../../../.cache/messagebox-v4/MB4-030/resume-20261112/A-db-observations-' +
          randomUUID() +
          '.json',
        import.meta.url,
      ),
      JSON.stringify(this.observations, null, 2) + '\n',
      { flag: 'wx' },
    );
  }
}
export async function openTenantInfrastructureFixture(): Promise<TenantInfrastructureFixture> {
  const fixture = new TenantInfrastructureFixture(await openAccessFixture());
  await fixture.observeMigrations();
  return fixture;
}

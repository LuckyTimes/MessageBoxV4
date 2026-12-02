import { PlatformLifecycleRegistry } from '#platform/database/platform-workspace-lifecycle.adapter';
import { WorkspaceAuthorityFacade } from '../../src/modules/workspaces/application/workspace-authority.facade.js';
import { PlatformCompletionRegistry } from '#platform/database/platform-completion.adapter';
import { PlatformScopeRegistry } from '#platform/database/platform-control.adapter';
import { CurrentAccessReadFacade } from '../../src/modules/access/infrastructure/access-read-plan.adapter.js';
import { DrizzleCurrentReadAccessFacts } from '../../src/modules/access/infrastructure/current-read-access-facts.js';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseRuntime } from '#platform/database/database.module';
import { ScopeRegistry, TenantDatabase } from '#platform/database/transaction';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { PostgresTransactionRunner } from '#platform/database/transaction-runner.adapter';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import {
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
} from '#platform/database/control-operation.adapter';
import { CurrentLocalAuthentication } from '../../src/modules/identity/application/local-auth.facade.js';
import { CurrentIdentityFacade } from '../../src/modules/identity/application/memberships.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { DrizzleMembershipRepositoryFactory } from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import { WorkspaceLifecycleFacade } from '../../src/modules/workspaces/application/workspace-lifecycle.facade.js';
import { DrizzleWorkspaceLifecycleRepository } from '../../src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { CurrentAccessFacade } from '../../src/modules/access/infrastructure/access-policy-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';

export interface AccessScenario {
  readonly tenantId: string;
  readonly actorId: string;
  readonly targetId: string;
  readonly sessionId: string;
  readonly membershipId: string;
  readonly cookie: string;
}
interface ScenarioOptions {
  readonly role?: 'tenant_admin' | 'manager';
  readonly actorOwner?: boolean;
  readonly targetOwner?: boolean;
}
interface AccessServices {
  readonly database: TenantDatabase;
  readonly runner: PostgresTransactionRunner;
  readonly authentication: CurrentLocalAuthentication;
  readonly facade: CurrentAccessFacade;
  readonly read: CurrentAccessReadFacade;
  readonly identity: CurrentIdentityFacade;
  readonly workspace: WorkspaceLifecycleFacade;
}
async function createIdentity(
  database: TenantDatabase,
  runner: PostgresTransactionRunner,
  runtime: DatabaseRuntime,
): Promise<CurrentIdentityFacade> {
  const codec = new PasswordCodecAdapter();
  const statements = new PinnedCredentialLookupStatements();
  const lookup = new PrivateCredentialCandidateLookup(
    new PostgresLocalCredentialLookup(runtime.pool, statements),
    statements,
  );
  await lookup.onModuleInit();
  return new CurrentIdentityFacade(
    runner,
    new DrizzleMembershipRepositoryFactory(database, codec),
    codec,
    lookup,
  );
}
function createWorkspace(
  database: TenantDatabase,
  runner: PostgresTransactionRunner,
  registry: ScopeRegistry,
): WorkspaceLifecycleFacade {
  const controls = new PlatformScopeRegistry();
  return new WorkspaceLifecycleFacade(
    runner,
    new DrizzleWorkspaceLifecycleRepository(database),
    new RecordEventUseCase(runner, new DrizzleAuditRepository(database)),
    new WorkspaceAuthorityFacade(
      new PlatformCompletionRegistry(controls, registry),
      new PlatformLifecycleRegistry(controls, registry),
    ),
  );
}
async function createServices(
  fixture: DatabaseFixture,
  runtime: DatabaseRuntime,
): Promise<AccessServices> {
  const registry = new ScopeRegistry();
  const database = new TenantDatabase(registry);
  const admission = new TenantAdmissionRegistry();
  const runner = new PostgresTransactionRunner(runtime.pool, registry, admission);
  const identity = await createIdentity(database, runner, runtime);
  const workspace = createWorkspace(database, runner, registry);
  const statements = new PinnedSessionLookupStatements();
  const reader = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(runtime.pool, statements),
    statements,
    database,
  );
  const authentication = new CurrentLocalAuthentication(reader, runner, identity, workspace);
  admission.registerIdentityVerifier(authentication);
  const contexts = new AccessContextResolver(
    runner,
    deliveryLocalAuthentication(authentication),
    identity,
    workspace,
  );
  const read = new CurrentAccessReadFacade(
    contexts,
    new DrizzleCurrentReadAccessFacts(runner, database),
  );
  const facade = new CurrentAccessFacade(contexts, new DrizzleCurrentAccessFacts(runner, database));
  if (!fixture.runtimeUrl) throw new Error('Missing synthetic runtime');
  return { database, runner, identity, workspace, authentication, facade, read };
}
export class AccessFixture {
  private readonly tenants: string[] = [];
  private seedObserver: ((tenantId: string) => Promise<void>) | undefined;
  observeSeeds(observer: (tenantId: string) => Promise<void>): void {
    if (this.seedObserver) throw new Error('Seed observer already registered');
    this.seedObserver = observer;
  }
  constructor(
    readonly database: DatabaseFixture,
    private readonly runtime: DatabaseRuntime,
    readonly services: AccessServices,
    private readonly seedConfig: Readonly<{ encoded: string; applicationName: string }>,
  ) {}
  get applicationName(): string {
    return this.seedConfig.applicationName;
  }
  get trackedTenantIds(): readonly string[] {
    return Object.freeze([...this.tenants]);
  }
  async seed(options: ScenarioOptions = {}): Promise<AccessScenario> {
    const tenantId = randomUUID();
    this.tenants.push(tenantId);
    await this.seedObserver?.(tenantId);
    const scenario = {
      tenantId,
      actorId: randomUUID(),
      targetId: randomUUID(),
      sessionId: randomUUID(),
      membershipId: randomUUID(),
      cookie: createLocalCredential(tenantId),
    };
    await this.seedIdentity(scenario, options);
    await this.seedAuthority(scenario);
    await this.seedSession(scenario);
    return scenario;
  }
  async run<T>(
    scenario: AccessScenario,
    mode: LockMode,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const proof = await this.services.authentication.verifyCookie(scenario.cookie);
    return this.services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: scenario.tenantId,
            resourceId: scenario.tenantId,
            mode,
          },
        ],
      },
      (scope) => work(scope, proof),
    );
  }
  private async seedIdentity(scenario: AccessScenario, options: ScenarioOptions): Promise<void> {
    const { tenantId, actorId, targetId, membershipId } = scenario;
    await this.database.admin.query(
      "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Access actor',true),($4,$2,$5,'Access target',true)",
      [actorId, tenantId, actorId + '@example.invalid', targetId, targetId + '@example.invalid'],
    );
    await this.database.admin.query(
      "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,$4,true,$5,1,1,1),($6,$2,$7,'tenant_admin',true,$8,1,1,1)",
      [
        membershipId,
        tenantId,
        actorId,
        options.role ?? 'tenant_admin',
        options.actorOwner ?? true,
        randomUUID(),
        targetId,
        options.targetOwner ?? true,
      ],
    );
    await this.database.admin.query(
      'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1),($5,$2,$6,$4,1)',
      [randomUUID(), tenantId, actorId, this.seedConfig.encoded, randomUUID(), targetId],
    );
  }
  private async seedAuthority(scenario: AccessScenario): Promise<void> {
    await this.database.admin.query(
      "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
      [scenario.tenantId, randomUUID()],
    );
    await this.database.admin.query(
      'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
      [randomUUID(), scenario.tenantId],
    );
    await this.database.admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
      [randomUUID(), scenario.tenantId, scenario.actorId],
    );
  }
  private async seedSession(scenario: AccessScenario): Promise<void> {
    const hash = Buffer.from(parseLocalCredential(scenario.cookie).credentialHash, 'hex');
    await this.database.admin.query(
      "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
      [
        scenario.sessionId,
        scenario.tenantId,
        scenario.actorId,
        scenario.membershipId,
        hash,
        Buffer.alloc(32, 7),
      ],
    );
  }
  async close(): Promise<void> {
    const ids = this.tenants;
    for (const table of [
      'identity.local_auth_sessions',
      'identity.change_intent_receipts',
      'identity.change_intents',
      'identity.password_credentials',
      'identity.memberships',
      'identity.users',
      'access.change_intents',
      'access.account_groups',
      'access.account_assignment_states',
      'access.user_groups',
      'access.groups',
      'access.user_send_policies',
      'access.authority_revisions',
      'audit.events',
    ]) {
      await this.database.admin.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [
        ids,
      ]);
    }
    await this.database.admin.query('DELETE FROM workspaces.workspaces WHERE id=ANY($1::uuid[])', [
      ids,
    ]);
    await this.runtime.onApplicationShutdown();
    await this.database.close();
  }
}
export async function openAccessFixture(): Promise<AccessFixture> {
  const database = await openDatabaseFixture('generated');
  const applicationName = 'access-race-' + randomUUID();
  const runtimeUrl = new URL(database.runtimeUrl);
  runtimeUrl.searchParams.set('application_name', applicationName);
  const runtime = new DatabaseRuntime(
    new AppConfig({
      NODE_ENV: 'test',
      DATABASE_URL: runtimeUrl.href,
      PORT: 3000,
      CORS_ORIGINS: '',
    }),
  );
  const services = await createServices(database, runtime);
  const encoded = await new PasswordCodecAdapter().hash('synthetic-access-password');
  return new AccessFixture(database, runtime, services, { encoded, applicationName });
}

import { WorkspaceAuthorityFacade } from '../../src/modules/workspaces/application/workspace-authority.facade.js';
import { PlatformLifecycleRegistry } from '#platform/database/platform-workspace-lifecycle.adapter';
import { PlatformScopeRegistry } from '#platform/database/platform-control.adapter';
import { PlatformCompletionRegistry } from '#platform/database/platform-completion.adapter';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseRuntime } from '#platform/database/database.module';
import { ScopeRegistry, TenantDatabase } from '#platform/database/transaction';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { PostgresTransactionRunner } from '#platform/database/transaction-runner.adapter';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import { CurrentLocalAuthentication } from '../../src/modules/identity/application/local-auth.facade.js';
import { CurrentIdentityFacade } from '../../src/modules/identity/application/memberships.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { DrizzleMembershipRepositoryFactory } from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import { WorkspaceLifecycleFacade } from '../../src/modules/workspaces/application/workspace-lifecycle.facade.js';
import { DrizzleWorkspaceLifecycleRepository } from '../../src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';

export interface LocalAuthScenario {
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
interface LocalAuthServices {
  readonly tenantDatabase: TenantDatabase;
  readonly runner: PostgresTransactionRunner;
  readonly authentication: CurrentLocalAuthentication;
  readonly identity: CurrentIdentityFacade;
  readonly workspace: WorkspaceLifecycleFacade;
}
function createIdentity(
  database: TenantDatabase,
  runner: PostgresTransactionRunner,
  runtime: DatabaseRuntime,
): CurrentIdentityFacade {
  const codec = new PasswordCodecAdapter();
  const statements = new PinnedCredentialLookupStatements();
  const lookup = new PrivateCredentialCandidateLookup(
    new PostgresLocalCredentialLookup(runtime.pool, statements),
    statements,
  );
  return new CurrentIdentityFacade(
    runner,
    new DrizzleMembershipRepositoryFactory(database, codec),
    codec,
    lookup,
  );
}
function workspaceAuthority(registry: ScopeRegistry): WorkspaceAuthorityFacade {
  const controls = new PlatformScopeRegistry();
  return new WorkspaceAuthorityFacade(new PlatformCompletionRegistry(controls, registry), new PlatformLifecycleRegistry(controls, registry));
}
function createWorkspace(
  database: TenantDatabase,
  runner: PostgresTransactionRunner,
  registry: ScopeRegistry,
): WorkspaceLifecycleFacade {
  return new WorkspaceLifecycleFacade(
    runner,
    new DrizzleWorkspaceLifecycleRepository(database),
    new RecordEventUseCase(runner, new DrizzleAuditRepository(database)),
    workspaceAuthority(registry),
  );
}
function createServices(fixture: DatabaseFixture, runtime: DatabaseRuntime): LocalAuthServices {
  const registry = new ScopeRegistry();
  const database = new TenantDatabase(registry);
  const admission = new TenantAdmissionRegistry();
  const runner = new PostgresTransactionRunner(runtime.pool, registry, admission);
  const identity = createIdentity(database, runner, runtime);
  const workspace = createWorkspace(database, runner, registry);
  const statements = new PinnedSessionLookupStatements();
  const reader = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(runtime.pool, statements),
    statements,
    database,
  );
  const authentication = new CurrentLocalAuthentication(reader, runner, identity, workspace);
  admission.registerIdentityVerifier(authentication);
  if (!fixture.runtimeUrl) throw new Error('Missing synthetic runtime');
  return { runner, identity, workspace, authentication, tenantDatabase: database };
}
export class LocalAuthFixture {
  private readonly tenants: string[] = [];
  constructor(
    readonly database: DatabaseFixture,
    private readonly runtime: DatabaseRuntime,
    readonly services: LocalAuthServices,
    private readonly encoded: string,
  ) {}
  async seed(options: ScenarioOptions = {}): Promise<LocalAuthScenario> {
    const tenantId = randomUUID();
    this.tenants.push(tenantId);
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
    scenario: LocalAuthScenario,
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
  private async seedIdentity(scenario: LocalAuthScenario, options: ScenarioOptions): Promise<void> {
    const { tenantId, actorId, targetId, membershipId } = scenario;
    await this.database.admin.query(
      "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Local auth actor',true),($4,$2,$5,'Local auth target',true)",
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
      [randomUUID(), tenantId, actorId, this.encoded, randomUUID(), targetId],
    );
  }
  private async seedAuthority(scenario: LocalAuthScenario): Promise<void> {
    await this.database.admin.query(
      "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
      [scenario.tenantId, randomUUID()],
    );
  }
  private async seedSession(scenario: LocalAuthScenario): Promise<void> {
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
export async function openLocalAuthFixture(): Promise<LocalAuthFixture> {
  const database = await openDatabaseFixture('generated');
  const runtime = new DatabaseRuntime(
    new AppConfig({
      NODE_ENV: 'test',
      DATABASE_URL: database.runtimeUrl,
      PORT: 3000,
      CORS_ORIGINS: '',
    }),
  );
  const services = createServices(database, runtime);
  const encoded = await new PasswordCodecAdapter().hash('synthetic-local-auth-password');
  return new LocalAuthFixture(database, runtime, services, encoded);
}

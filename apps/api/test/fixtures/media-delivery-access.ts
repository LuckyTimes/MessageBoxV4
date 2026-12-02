import { AccessFixture } from './access.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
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
import { WorkspaceLifecycleFacade } from '../../src/modules/workspaces/application/workspace-lifecycle.facade.js';
import { DrizzleWorkspaceLifecycleRepository } from '../../src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { CurrentAccessFacade } from '../../src/modules/access/infrastructure/access-policy-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';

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

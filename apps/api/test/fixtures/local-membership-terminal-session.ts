import type { LocalMutationHeaders } from '../../src/modules/identity/application/local-auth.js';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import { ScopeRegistry, TenantDatabase } from '#platform/database/transaction';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { PostgresTransactionRunner } from '#platform/database/transaction-runner.adapter';
import { IdentityTerminalMutationWorkflow } from '#platform/database/identity-terminal-mutation';
import {
  PinnedIdentityTerminalMutation,
  PostgresIdentityTerminalMutation,
} from '#platform/database/identity-terminal-mutation.adapter';
import type {
  TransactionScope,
  TrustedTenantBinding,
  LockMode,
} from '#platform/database/transaction-scope';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import { CurrentLocalAuthentication } from '../../src/modules/identity/application/local-auth.facade.js';
import {
  CurrentIdentityFacade,
  type IdentityUpdate,
} from '../../src/modules/identity/application/memberships.js';
import { CurrentMembershipSelfChange } from '../../src/modules/identity/application/current-membership-self-change.facade.js';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import { CurrentLocalMembershipTerminalSession } from '../../src/modules/identity/infrastructure/local-membership-terminal-session.adapter.js';
import { LocalMembershipTerminalEvidence } from '../../src/modules/identity/infrastructure/local-membership-terminal-evidence.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import { DrizzleMembershipRepositoryFactory } from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { WorkspaceLifecycleFacade } from '../../src/modules/workspaces/application/workspace-lifecycle.facade.js';
import { WorkspaceAuthorityFacade } from '../../src/modules/workspaces/application/workspace-authority.facade.js';
import { DrizzleWorkspaceLifecycleRepository } from '../../src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { PlatformScopeRegistry } from '#platform/database/platform-control.adapter';
import { PlatformCompletionRegistry } from '#platform/database/platform-completion.adapter';
import { PlatformLifecycleRegistry } from '#platform/database/platform-workspace-lifecycle.adapter';
import {
  openLocalAuthFixture,
  type LocalAuthScenario,
  type LocalAuthFixture,
} from './local-auth.js';

export const terminalOrigin = 'https://terminal.example.invalid';
export function terminalHeaders(s: LocalAuthScenario): LocalMutationHeaders {
  return {
    cookie: 'mb_session=' + s.cookie,
    authorization: undefined,
    origin: terminalOrigin,
    csrfToken: deriveLocalSessionCsrf(s.cookie),
  };
}
type WorkflowInput = Readonly<{
  facade: CurrentLocalMembershipTerminalSession;
  memberships: CurrentMembershipSelfChange;
  intent: object;
  input: IdentityUpdate;
}>;
export class MembershipTerminalWorkflow extends IdentityTerminalMutationWorkflow {
  scope: TransactionScope | undefined;
  proof: object | undefined;
  receipt: unknown;
  applied = false;
  action: (scope: TransactionScope) => Promise<void>;
  constructor(readonly input: WorkflowInput) {
    super();
    this.action = (scope) => this.apply(scope);
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.input.facade.resolve(intent);
  }
  sessionDigest(intent: unknown): string {
    return this.input.facade.sessionDigest(intent);
  }
  revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    return this.applied
      ? this.input.facade.revalidateAfter(scope, intent, this.receipt)
      : this.input.facade.revalidateBefore(scope, intent);
  }
  async execute(scope: TransactionScope, intent: unknown): Promise<void> {
    this.scope = scope;
    this.proof = this.input.facade.originalProof(scope, intent);
    await this.action(scope);
  }
  private async apply(scope: TransactionScope): Promise<void> {
    const result = await this.input.memberships.apply(scope, this.input.input);
    this.receipt = result.receipt;
    await this.input.facade.applyPoststate(scope, this.input.intent, this.receipt);
    this.applied = true;
  }
  finish(intent: unknown): void {
    this.input.facade.finish(intent);
    this.input.memberships.finish(this.receipt);
  }
}
interface TerminalServices {
  scopes: ScopeRegistry;
  database: TenantDatabase;
  runner: PostgresTransactionRunner;
  identity: CurrentIdentityFacade;
  workspace: WorkspaceLifecycleFacade;
  reader: DrizzleLocalAuthRepository;
  authentication: CurrentLocalAuthentication;
  facade: CurrentLocalMembershipTerminalSession;
  memberships: CurrentMembershipSelfChange;
}
async function identityServices(
  seed: LocalAuthFixture,
  runner: PostgresTransactionRunner,
  database: TenantDatabase,
): Promise<CurrentIdentityFacade> {
  const codec = new PasswordCodecAdapter();
  const credentials = new PinnedCredentialLookupStatements();
  const lookup = new PrivateCredentialCandidateLookup(
    new PostgresLocalCredentialLookup(seed.database.pool, credentials),
    credentials,
  );
  await lookup.onModuleInit();
  return new CurrentIdentityFacade(
    runner,
    new DrizzleMembershipRepositoryFactory(database, codec),
    codec,
    lookup,
  );
}
function workspaceServices(
  runner: PostgresTransactionRunner,
  database: TenantDatabase,
  scopes: ScopeRegistry,
): WorkspaceLifecycleFacade {
  const controls = new PlatformScopeRegistry();
  const authority = new WorkspaceAuthorityFacade(
    new PlatformCompletionRegistry(controls, scopes),
    new PlatformLifecycleRegistry(controls, scopes),
  );
  return new WorkspaceLifecycleFacade(
    runner,
    new DrizzleWorkspaceLifecycleRepository(database),
    new RecordEventUseCase(runner, new DrizzleAuditRepository(database)),
    authority,
  );
}
async function createServices(seed: LocalAuthFixture): Promise<TerminalServices> {
  const scopes = new ScopeRegistry();
  const database = new TenantDatabase(scopes);
  const admissions = new TenantAdmissionRegistry();
  const runner = new PostgresTransactionRunner(seed.database.pool, scopes, admissions);
  const identity = await identityServices(seed, runner, database);
  const workspace = workspaceServices(runner, database, scopes);
  const statements = new PinnedSessionLookupStatements();
  const reader = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(seed.database.pool, statements),
    statements,
    database,
  );
  const authentication = new CurrentLocalAuthentication(reader, runner, identity, workspace);
  admissions.registerIdentityVerifier(authentication);
  const config = new AppConfig({
    NODE_ENV: 'test',
    PORT: 3000,
    CORS_ORIGINS: '',
    DATABASE_URL: seed.database.runtimeUrl,
    LOCAL_AUTH_PUBLIC_ORIGIN: terminalOrigin,
  });
  const cookies = new CurrentLocalCookieAuthentication(authentication, reader, config);
  const memberships = new CurrentMembershipSelfChange(runner, identity);
  const evidence = new LocalMembershipTerminalEvidence(authentication, runner, reader, workspace);
  const facade = new CurrentLocalMembershipTerminalSession(cookies, evidence, memberships);
  return {
    scopes,
    database,
    runner,
    identity,
    workspace,
    reader,
    authentication,
    memberships,
    facade,
  };
}
export class MembershipTerminalFixture {
  constructor(
    readonly seed: LocalAuthFixture,
    readonly core: TerminalServices,
  ) {}
  async scenario(): Promise<LocalAuthScenario> {
    const scenario = await this.seed.seed();
    await this.seed.database.admin.query(
      'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2',
      [hashLocalCsrf(deriveLocalSessionCsrf(scenario.cookie)), scenario.sessionId],
    );
    return scenario;
  }
  async run<T>(
    scenario: LocalAuthScenario,
    mode: LockMode,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const proof = await this.core.authentication.verifyCookie(scenario.cookie);
    return this.core.runner.run(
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
  async operation(
    scenario: LocalAuthScenario,
    patch: IdentityUpdate['patch'] = { name: 'Changed' },
  ): Promise<
    Readonly<{
      intent: object;
      workflow: MembershipTerminalWorkflow;
      executor: PostgresIdentityTerminalMutation;
    }>
  > {
    const { facade, memberships, scopes } = this.core;
    const intent = await facade.prepare(terminalHeaders(scenario));
    const workflow = new MembershipTerminalWorkflow({
      facade,
      memberships,
      intent,
      input: { userId: scenario.actorId, expectedConfigVersion: 1n, patch },
    });
    const registry = new PinnedIdentityTerminalMutation();
    registry.registerIdentityTerminalMutation(workflow);
    return {
      intent,
      workflow,
      executor: new PostgresIdentityTerminalMutation(this.seed.database.pool, scopes, registry),
    };
  }
  async session(
    scenario: LocalAuthScenario,
  ): Promise<Readonly<{ version: string; revoked: boolean; csrf: string }> | undefined> {
    const result = await this.seed.database.admin.query<{
      version: string;
      revoked: boolean;
      csrf: string;
    }>(
      "SELECT row_version::text AS version, revoked_at IS NOT NULL AS revoked, encode(csrf_hash,'hex') AS csrf FROM identity.local_auth_sessions WHERE id=$1",
      [scenario.sessionId],
    );
    return result.rows[0];
  }
  async waitForExpiry(scenario: LocalAuthScenario, expectedExpiry: string): Promise<void> {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const result = await this.seed.database.admin.query<{ expired: boolean; unchanged: boolean }>(
        'SELECT clock_timestamp()>=expires_at AS expired, expires_at=$2::timestamptz AS unchanged FROM identity.local_auth_sessions WHERE id=$1',
        [scenario.sessionId, expectedExpiry],
      );
      if (result.rows[0]?.unchanged !== true) throw new Error('Captured expiry changed');
      if (result.rows[0].expired) return;
      await this.seed.database.admin.query('SELECT pg_sleep(0.02)');
    }
    throw new Error('DB clock did not reach captured expiry');
  }
  close(): Promise<void> {
    return this.seed.close();
  }
}
export async function openMembershipTerminalFixture(): Promise<MembershipTerminalFixture> {
  const seed = await openLocalAuthFixture();
  return new MembershipTerminalFixture(seed, await createServices(seed));
}

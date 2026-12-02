import { WorkspaceAuthorityFacade } from '../../src/modules/workspaces/application/workspace-authority.facade.js';
import { PlatformLifecycleRegistry } from '#platform/database/platform-workspace-lifecycle.adapter';
import { PlatformScopeRegistry } from '#platform/database/platform-control.adapter';
import { PlatformCompletionRegistry } from '#platform/database/platform-completion.adapter';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseRuntime } from '#platform/database/database.module';
import { ScopeRegistry, TenantDatabase } from '#platform/database/transaction';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { PostgresTransactionRunner } from '#platform/database/transaction-runner.adapter';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import {
  PinnedBootstrapStatements,
  PostgresBootstrapControl,
} from '#platform/database/bootstrap-control.adapter';
import {
  PinnedLoginAttemptStatements,
  PostgresLoginAttemptWrite,
} from '#platform/database/control-write.adapter';
import {
  PinnedLocalSessionActivation,
  PostgresLocalSessionActivation,
} from '#platform/database/local-session-activation.adapter';
import { CurrentIdentityFacade } from '../../src/modules/identity/application/memberships.js';
import { LocalPasswordLogin } from '../../src/modules/identity/application/local-password-login.js';
import { CurrentLocalAuthentication } from '../../src/modules/identity/application/local-auth.facade.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { DrizzleMembershipRepositoryFactory } from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import { PersistentLocalLoginAttemptLimiter } from '../../src/modules/identity/infrastructure/local-login-attempt.adapter.js';
import {
  PersistentLocalAuthBootstrap,
  hashLocalBootstrapCredential,
} from '../../src/modules/identity/infrastructure/local-auth-bootstrap-credential.js';
import {
  LocalAuthActivationWorkflow,
  PersistentLocalPasswordActivation,
} from '../../src/modules/identity/infrastructure/local-auth-activation.adapter.js';
import { WorkspaceLifecycleFacade } from '../../src/modules/workspaces/application/workspace-lifecycle.facade.js';
import { DrizzleWorkspaceLifecycleRepository } from '../../src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import {
  openLocalAuthFixture,
  type LocalAuthFixture,
  type LocalAuthScenario,
} from '../fixtures/local-auth.js';

async function services(fixture: LocalAuthFixture) {
  const config = new AppConfig({
    NODE_ENV: 'test',
    DATABASE_URL: fixture.database.runtimeUrl,
    PORT: 3000,
    CORS_ORIGINS: '',
    LOCAL_AUTH_PUBLIC_ORIGIN: 'http://localhost',
    LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
  });
  const runtime = new DatabaseRuntime(config);
  const scopes = new ScopeRegistry();
  const database = new TenantDatabase(scopes);
  const admission = new TenantAdmissionRegistry();
  const runner = new PostgresTransactionRunner(runtime.pool, scopes, admission);
  const codec = new PasswordCodecAdapter();
  const credentials = new PinnedCredentialLookupStatements();
  const lookup = new PostgresLocalCredentialLookup(runtime.pool, credentials);
  const candidateLookup = new PrivateCredentialCandidateLookup(lookup, credentials);
  await candidateLookup.onModuleInit();
  const identity = new CurrentIdentityFacade(
    runner,
    new DrizzleMembershipRepositoryFactory(database, codec),
    codec,
    candidateLookup,
  );
  const controls = new PlatformScopeRegistry();
  const workspace = new WorkspaceLifecycleFacade(
    runner,
    new DrizzleWorkspaceLifecycleRepository(database),
    new RecordEventUseCase(runner, new DrizzleAuditRepository(database)),
    new WorkspaceAuthorityFacade(new PlatformCompletionRegistry(controls, scopes), new PlatformLifecycleRegistry(controls, scopes)),
  );
  const sessions = new PinnedSessionLookupStatements();
  const repository = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(runtime.pool, sessions),
    sessions,
    database,
  );
  const authentication = new CurrentLocalAuthentication(repository, runner, identity, workspace);
  admission.registerIdentityVerifier(authentication);
  const bootstraps = new PinnedBootstrapStatements();
  const bootstrap = new PersistentLocalAuthBootstrap(
    new PostgresBootstrapControl(runtime.pool, bootstraps),
    bootstraps,
    config,
  );
  const rates = new PinnedLoginAttemptStatements();
  const limiter = new PersistentLocalLoginAttemptLimiter(
    new PostgresLoginAttemptWrite(runtime.pool, rates),
    rates,
    lookup,
    config,
  );
  const activations = new PinnedLocalSessionActivation();
  const workflow = new LocalAuthActivationWorkflow(identity, workspace, repository, activations);
  workflow.onModuleInit();
  const activation = new PostgresLocalSessionActivation(runtime.pool, scopes, activations);
  const login = new LocalPasswordLogin(
    bootstrap,
    limiter,
    new PersistentLocalPasswordActivation(workflow, activation),
  );
  return { runtime, bootstrap, login, authentication, runner, activation };
}
type Services = Awaited<ReturnType<typeof services>>;
let fixture: LocalAuthFixture | undefined;
let current: Services | undefined;
function state(): Readonly<{ fixture: LocalAuthFixture; services: Services }> {
  if (!fixture || !current) throw new Error('Missing fixture');
  return { fixture, services: current };
}
async function loginInput(scenario: LocalAuthScenario) {
  const bootstrap = await state().services.bootstrap.restoreOrAllocate(undefined, '192.0.2.26');
  return {
    candidateTenantId: scenario.tenantId,
    email: scenario.actorId + '@example.invalid',
    password: 'synthetic-local-auth-password',
    bootstrapCredential: bootstrap.credential,
    csrfToken: bootstrap.csrfToken,
    trustedIp: '192.0.2.26',
  };
}

describe('actual closed local session activation', () => {
  beforeAll(async () => {
    fixture = await openLocalAuthFixture();
    current = await services(fixture);
  });
  afterAll(async () => {
    await current?.runtime.onApplicationShutdown();
    await fixture?.close();
  });
  it('consumes bootstrap and returns a verifiable current session after commit', async () => {
    const scenario = await state().fixture.seed();
    const input = await loginInput(scenario);
    const result = await state().services.login.execute(input);
    const proof = await state().services.authentication.verifyCookie(result.credential);
    expect(state().services.authentication.resolve(proof).tenantId).toBe(scenario.tenantId);
    await expect(
      state().services.bootstrap.require(input.bootstrapCredential, input.csrfToken),
    ).rejects.toThrow();
  });
  it('rejects bootstrap replay without creating another session', async () => {
    const scenario = await state().fixture.seed();
    const input = await loginInput(scenario);
    await state().services.login.execute(input);
    await expect(state().services.login.execute(input)).rejects.toThrow();
    const result = await state().fixture.database.admin.query<{ count: number }>(
      'SELECT count(*)::integer AS count FROM identity.local_auth_sessions WHERE tenant_id=$1',
      [scenario.tenantId],
    );
    expect(result.rows[0]?.count).toBe(2);
  });
  it('revokes the same tenant predecessor atomically', async () => {
    const scenario = await state().fixture.seed();
    const input = await loginInput(scenario);
    await state().services.login.execute({ ...input, predecessorCredential: scenario.cookie });
    await expect(state().services.authentication.verifyCookie(scenario.cookie)).rejects.toThrow();
  });
  it('keeps other tenant predecessor independent with original expiry', async () => {
    const first = await state().fixture.seed();
    const second = await state().fixture.seed();
    const before = await state().fixture.database.admin.query(
      'SELECT expires_at,revoked_at FROM identity.local_auth_sessions WHERE id=$1',
      [first.sessionId],
    );
    const input = await loginInput(second);
    const result = await state().services.login.execute({
      ...input,
      predecessorCredential: first.cookie,
    });
    const proof = await state().services.authentication.verifyCookie(result.credential);
    expect(state().services.authentication.resolve(proof).tenantId).toBe(second.tenantId);
    const after = await state().fixture.database.admin.query(
      'SELECT expires_at,revoked_at FROM identity.local_auth_sessions WHERE id=$1',
      [first.sessionId],
    );
    expect(after.rows).toEqual(before.rows);
  });
  it('rejects wrong password without consuming bootstrap or revoking predecessor', async () => {
    const scenario = await state().fixture.seed();
    const input = await loginInput(scenario);
    await expect(
      state().services.login.execute({
        ...input,
        password: 'incorrect',
        predecessorCredential: scenario.cookie,
      }),
    ).rejects.toThrow();
    await state().services.bootstrap.require(input.bootstrapCredential, input.csrfToken);
    await expect(
      state().services.authentication.verifyCookie(scenario.cookie),
    ).resolves.toBeDefined();
  });
  it('restores a bootstrap without extending its fixed expiry', async () => {
    const input = await state().services.bootstrap.restoreOrAllocate(undefined, '192.0.2.26');
    const hash = Buffer.from(hashLocalBootstrapCredential(input.credential), 'hex');
    const before = await state().fixture.database.admin.query(
      'SELECT expires_at FROM identity.local_auth_bootstraps WHERE token_hash=$1',
      [hash],
    );
    expect(
      await state().services.bootstrap.restoreOrAllocate(input.credential, '192.0.2.26'),
    ).toEqual(input);
    const after = await state().fixture.database.admin.query(
      'SELECT expires_at FROM identity.local_auth_bootstraps WHERE token_hash=$1',
      [hash],
    );
    expect(after.rows).toEqual(before.rows);
  });
  it('rejects forged activation intents at the actual finite executor', async () => {
    await expect(state().services.activation.activate(Object.freeze({}))).rejects.toThrow();
  });
});

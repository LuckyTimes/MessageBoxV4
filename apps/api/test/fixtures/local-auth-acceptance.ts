import { LocalSessionRestore } from '../../src/modules/identity/application/local-auth.js';
import {
  LocalAuthTerminationWorkflow,
  PersistentLocalPasswordLogout,
} from '../../src/modules/identity/infrastructure/local-auth-termination.adapter.js';
import {
  PinnedLocalSessionTermination,
  PostgresLocalSessionTermination,
} from '#platform/database/local-session-termination.adapter';
import type { LocalLoginAttemptResult } from '../../src/modules/identity/application/local-login-attempt.port.js';
import type { LocalBootstrap } from '../../src/modules/identity/application/local-auth-bootstrap.js';
import type { LoginAttemptReservation } from '#platform/database/control-write';
import { createHmac, randomBytes } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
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
import {
  LocalPasswordLogin,
  type LocalPasswordLoginInput,
} from '../../src/modules/identity/application/local-password-login.js';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import {
  PersistentLocalLoginAttemptLimiter,
  canonicalIp,
} from '../../src/modules/identity/infrastructure/local-login-attempt.adapter.js';
import {
  PersistentLocalAuthBootstrap,
  hashLocalBootstrapCredential,
} from '../../src/modules/identity/infrastructure/local-auth-bootstrap-credential.js';
import {
  LocalAuthActivationWorkflow,
  PersistentLocalPasswordActivation,
} from '../../src/modules/identity/infrastructure/local-auth-activation.adapter.js';
import {
  openMembershipTerminalFixture,
  type MembershipTerminalFixture,
} from './local-membership-terminal-session.js';
import type { LocalAuthScenario } from './local-auth.js';

interface Services {
  readonly config: AppConfig;
  readonly normalization: PostgresLocalCredentialLookup;
  readonly limiter: PersistentLocalLoginAttemptLimiter;
  readonly rates: PostgresLoginAttemptWrite;
  readonly bootstrap: PersistentLocalAuthBootstrap;
  readonly bootstraps: PostgresBootstrapControl;
  readonly workflow: LocalAuthActivationWorkflow;
  readonly login: LocalPasswordLogin;
  readonly logout: PersistentLocalPasswordLogout;
  readonly restore: LocalSessionRestore;
}
async function limiter(terminal: MembershipTerminalFixture, config: AppConfig) {
  const statements = new PinnedCredentialLookupStatements();
  const normalization = new PostgresLocalCredentialLookup(terminal.seed.database.pool, statements);
  await new PrivateCredentialCandidateLookup(normalization, statements).onModuleInit();
  const rates = new PinnedLoginAttemptStatements();
  const port = new PostgresLoginAttemptWrite(terminal.seed.database.pool, rates);
  return {
    normalization,
    rates: port,
    limiter: new PersistentLocalLoginAttemptLimiter(port, rates, normalization, config),
  };
}
function logout(terminal: MembershipTerminalFixture): PersistentLocalPasswordLogout {
  const registration = new PinnedLocalSessionTermination();
  const c = terminal.core;
  const workflow = new LocalAuthTerminationWorkflow(
    c.reader,
    c.identity,
    c.workspace,
    registration,
  );
  workflow.onModuleInit();
  return new PersistentLocalPasswordLogout(
    workflow,
    new PostgresLocalSessionTermination(terminal.seed.database.pool, c.scopes, registration),
  );
}
async function services(terminal: MembershipTerminalFixture): Promise<Services> {
  const config = new AppConfig({
    NODE_ENV: 'test',
    DATABASE_URL: terminal.seed.database.runtimeUrl,
    PORT: 3000,
    CORS_ORIGINS: '',
    LOCAL_AUTH_PUBLIC_ORIGIN: 'https://auth-acceptance.example.invalid',
    LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
  });
  const limits = await limiter(terminal, config);
  const statements = new PinnedBootstrapStatements();
  const bootstraps = new PostgresBootstrapControl(terminal.seed.database.pool, statements);
  const bootstrap = new PersistentLocalAuthBootstrap(bootstraps, statements, config);
  const activations = new PinnedLocalSessionActivation();
  const { identity, workspace, reader, scopes } = terminal.core;
  const workflow = new LocalAuthActivationWorkflow(identity, workspace, reader, activations);
  workflow.onModuleInit();
  const activation = new PostgresLocalSessionActivation(
    terminal.seed.database.pool,
    scopes,
    activations,
  );
  const login = new LocalPasswordLogin(
    bootstrap,
    limits.limiter,
    new PersistentLocalPasswordActivation(workflow, activation),
  );
  return {
    config,
    ...limits,
    bootstrap,
    bootstraps,
    workflow,
    login,
    logout: logout(terminal),
    restore: new LocalSessionRestore(
      terminal.core.authentication,
      terminal.core.runner,
      terminal.core.identity,
      terminal.core.reader,
    ),
  };
}
export class LocalAuthAcceptanceFixture {
  private readonly rateKeys = new Set<string>();
  private readonly bootstrapKeys = new Set<string>();
  constructor(
    readonly terminal: MembershipTerminalFixture,
    readonly services: Services,
  ) {}
  async bucket(email: string, ip = '192.0.2.26'): Promise<string> {
    const key = this.services.config.localAuthRateKey;
    if (!key) throw new Error('Missing synthetic rate key');
    const normalized = await this.services.normalization.normalizeEmail(email);
    const digest = createHmac('sha256', Buffer.from(key, 'base64url'))
      .update(JSON.stringify(['messagebox-v4/login-attempt/v1', canonicalIp(ip), normalized]))
      .digest('hex');
    this.rateKeys.add(digest);
    return digest;
  }
  async reserve(email: string, ip = '192.0.2.26'): Promise<LocalLoginAttemptResult> {
    await this.bucket(email, ip);
    return this.services.limiter.reserve({ email, trustedIp: ip });
  }
  reserveDigest(digest: string): Promise<LoginAttemptReservation> {
    this.rateKeys.add(digest);
    return this.services.rates.reserveLoginAttempt({ bucketDigest: digest });
  }
  async allocate(ip = '192.0.2.27'): Promise<LocalBootstrap> {
    const result = await this.services.bootstrap.restoreOrAllocate(undefined, ip);
    this.bootstrapKeys.add(hashLocalBootstrapCredential(result.credential));
    return result;
  }
  async allocateDigest(): Promise<void> {
    const digest = randomBytes(32).toString('hex');
    this.bootstrapKeys.add(digest);
    await this.services.bootstraps.allocate({
      tokenDigest: digest,
      csrfDigest: randomBytes(32).toString('hex'),
      ipDigest: randomBytes(32).toString('hex'),
    });
  }
  async input(s: LocalAuthScenario): Promise<LocalPasswordLoginInput> {
    const b = await this.allocate();
    await this.bucket(s.actorId + '@example.invalid');
    return {
      candidateTenantId: s.tenantId,
      email: s.actorId + '@example.invalid',
      password: 'synthetic-local-auth-password',
      bootstrapCredential: b.credential,
      csrfToken: b.csrfToken,
      trustedIp: '192.0.2.26',
    };
  }
  async backend(scope: TransactionScope, s: LocalAuthScenario): Promise<number> {
    const row = (
      await this.terminal.core.database
        .resolve(scope, { tenantId: s.tenantId, actorId: s.actorId })
        .execute(sql`SELECT pg_backend_pid() AS pid`)
    ).rows[0];
    if (typeof row?.['pid'] !== 'number') throw new Error('Missing synthetic backend');
    return row['pid'];
  }
  async waitBlocked(blocker: number): Promise<void> {
    let previous: string | undefined;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const result = await this.terminal.seed.database.admin.query<{ attempted: string }>(
        "SELECT query_start::text AS attempted FROM pg_stat_activity WHERE datname=current_database() AND usename='mb4_runtime' AND pid<>$1 AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
        [blocker],
      );
      const current = result.rows[0]?.attempted;
      if (current && previous && current !== previous) return;
      if (current) previous = current;
      await this.terminal.seed.database.admin.query('SELECT pg_sleep(0.005)');
    }
    throw new Error('No observed repeated authority acquisition');
  }
  async reservations(email: string, count: number): Promise<readonly LocalLoginAttemptResult[]> {
    const results: LocalLoginAttemptResult[] = [];
    for (let n = 0; n < count; n += 1) results.push(await this.reserve(email));
    return results;
  }
  async clearGlobals(): Promise<void> {
    await this.terminal.seed.database.admin.query(
      'DELETE FROM identity.local_login_attempts WHERE bucket_digest=ANY($1::bytea[])',
      [[...this.rateKeys].map((v) => Buffer.from(v, 'hex'))],
    );
    await this.terminal.seed.database.admin.query(
      'DELETE FROM identity.local_auth_bootstraps WHERE token_hash=ANY($1::bytea[])',
      [[...this.bootstrapKeys].map((v) => Buffer.from(v, 'hex'))],
    );
    this.rateKeys.clear();
    this.bootstrapKeys.clear();
  }
  async close(): Promise<void> {
    await this.clearGlobals();
    await this.terminal.close();
  }
}
export async function openLocalAuthAcceptanceFixture(): Promise<LocalAuthAcceptanceFixture> {
  const terminal = await openMembershipTerminalFixture();
  return new LocalAuthAcceptanceFixture(terminal, await services(terminal));
}
export function barrier(): Readonly<{ ready: Promise<void>; release: () => void }> {
  let release = (): void => {
    throw new Error('Uninitialized barrier');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}

import { NativeAccountServiceAdmission } from './native-account-service.js';
import {
  IdentityTerminalMutationPort,
  IdentityTerminalMutationRegistration,
} from './identity-terminal-mutation.js';
import {
  PinnedIdentityTerminalMutation,
  PostgresIdentityTerminalMutation,
} from './identity-terminal-mutation.adapter.js';
import { platformControlProviders, platformControlExports } from './platform-control.providers.js';
import {
  LocalSessionTerminationPort,
  LocalSessionTerminationRegistration,
} from './local-session-termination.js';
import {
  PinnedLocalSessionTermination,
  PostgresLocalSessionTermination,
} from './local-session-termination.adapter.js';
import { BootstrapControlPort, BootstrapControlRegistration } from './bootstrap-control.js';
import {
  PinnedBootstrapStatements,
  PostgresBootstrapControl,
} from './bootstrap-control.adapter.js';
import {
  LocalSessionActivationPort,
  LocalSessionActivationRegistration,
} from './local-session-activation.js';
import {
  PinnedLocalSessionActivation,
  PostgresLocalSessionActivation,
} from './local-session-activation.adapter.js';
import {
  LoginAttemptWritePort,
  LoginAttemptWriteRegistration,
  SecurityDenialWritePort,
  SecurityDenialWriteRegistration,
} from './control-write.js';
import {
  PinnedLoginAttemptStatements,
  PostgresLoginAttemptWrite,
  PinnedSecurityDenialStatement,
  PostgresSecurityDenialWrite,
} from './control-write.adapter.js';
import { TenantAdmissionRegistry } from './tenant-admission.js';
import {
  LocalCredentialLookupPort,
  LocalCredentialLookupRegistration,
} from './control-operation.js';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
} from './control-operation.adapter.js';
import { LocalSessionLookupPort, LocalSessionLookupRegistration } from './control-operation.js';
import {
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from './control-operation.adapter.js';
import { Module, type OnApplicationShutdown } from '@nestjs/common';
import { Pool, types } from 'pg';
import { AppConfig } from '#platform/config/app-config';
import { ConfigModule } from '#platform/config/config.module';
import { ReadinessPort } from '#platform/health/readiness.port';
import { DatabaseUnavailableError, TransactionRunner } from './transaction-runner.js';
import { PostgresTransactionRunner } from './transaction-runner.adapter.js';
import { Checkout, DATABASE, DatabasePool, ScopeRegistry, TenantDatabase } from './transaction.js';

function isParser(value: unknown): value is (input: string) => unknown {
  return typeof value === 'function';
}

export class DatabaseRuntime extends ReadinessPort implements OnApplicationShutdown {
  readonly pool: DatabasePool;
  private closed = false;
  constructor(config: AppConfig) {
    super();
    const role = decodeURIComponent(new URL(config.databaseUrl).username);
    if (!role) throw new DatabaseUnavailableError();
    const pool = new Pool({
      connectionString: config.databaseUrl,
      max: 16,
      connectionTimeoutMillis: 1000,
      idleTimeoutMillis: 30000,
      types: {
        getTypeParser: (oid, format) => {
          if (
            oid === types.builtins.INT8 ||
            oid === types.builtins.TIMESTAMP ||
            oid === types.builtins.TIMESTAMPTZ
          )
            return (value: string) => value;
          const parser: unknown = types.getTypeParser(oid, format);
          if (!isParser(parser)) throw new DatabaseUnavailableError();
          return (value: string): unknown => {
            const parsed: unknown = parser(value);
            return parsed;
          };
        },
      },
    });
    this.pool = new DatabasePool(pool, role);
  }

  async check(): Promise<boolean> {
    if (this.closed) return false;
    const controller = new AbortController();
    let checkout: Checkout | undefined;
    const timer = setTimeout(() => {
      controller.abort();
      if (checkout) this.pool.discard(checkout);
    }, 1000);
    try {
      checkout = await this.pool.checkout(controller.signal);
      await this.pool.verify(checkout);
      await checkout.client.query('SELECT 1');
      await this.pool.release(checkout);
      return !controller.signal.aborted && !this.closed;
    } catch {
      if (checkout) this.pool.discard(checkout);
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await this.pool.shutdown();
  }
}

const scopeRegistry = Symbol('MESSAGEBOX_PRIVATE_SCOPE_REGISTRY');

@Module({
  imports: [ConfigModule],
  providers: [
    ...platformControlProviders(scopeRegistry, DatabaseRuntime),
    {
      provide: PinnedIdentityTerminalMutation,
      useFactory: () => new PinnedIdentityTerminalMutation(),
    },
    { provide: IdentityTerminalMutationRegistration, useExisting: PinnedIdentityTerminalMutation },
    {
      provide: IdentityTerminalMutationPort,
      useFactory: (
        runtime: DatabaseRuntime,
        scopes: ScopeRegistry,
        registry: PinnedIdentityTerminalMutation,
      ): IdentityTerminalMutationPort =>
        new PostgresIdentityTerminalMutation(runtime.pool, scopes, registry),
      inject: [DatabaseRuntime, scopeRegistry, PinnedIdentityTerminalMutation],
    },
    {
      provide: PinnedLocalSessionTermination,
      useFactory: (): PinnedLocalSessionTermination => new PinnedLocalSessionTermination(),
    },
    { provide: LocalSessionTerminationRegistration, useExisting: PinnedLocalSessionTermination },
    {
      provide: LocalSessionTerminationPort,
      useFactory: (
        runtime: DatabaseRuntime,
        scopes: ScopeRegistry,
        registry: PinnedLocalSessionTermination,
      ): LocalSessionTerminationPort =>
        new PostgresLocalSessionTermination(runtime.pool, scopes, registry),
      inject: [DatabaseRuntime, scopeRegistry, PinnedLocalSessionTermination],
    },
    {
      provide: PinnedBootstrapStatements,
      useFactory: (): PinnedBootstrapStatements => new PinnedBootstrapStatements(),
    },
    { provide: BootstrapControlRegistration, useExisting: PinnedBootstrapStatements },
    {
      provide: BootstrapControlPort,
      useFactory: (
        runtime: DatabaseRuntime,
        statements: PinnedBootstrapStatements,
      ): BootstrapControlPort => new PostgresBootstrapControl(runtime.pool, statements),
      inject: [DatabaseRuntime, PinnedBootstrapStatements],
    },
    {
      provide: PinnedLocalSessionActivation,
      useFactory: (): PinnedLocalSessionActivation => new PinnedLocalSessionActivation(),
    },
    { provide: LocalSessionActivationRegistration, useExisting: PinnedLocalSessionActivation },
    {
      provide: LocalSessionActivationPort,
      useFactory: (
        runtime: DatabaseRuntime,
        scopes: ScopeRegistry,
        registry: PinnedLocalSessionActivation,
      ): LocalSessionActivationPort =>
        new PostgresLocalSessionActivation(runtime.pool, scopes, registry),
      inject: [DatabaseRuntime, scopeRegistry, PinnedLocalSessionActivation],
    },
    {
      provide: PinnedLoginAttemptStatements,
      useFactory: (): PinnedLoginAttemptStatements => new PinnedLoginAttemptStatements(),
    },
    { provide: LoginAttemptWriteRegistration, useExisting: PinnedLoginAttemptStatements },
    {
      provide: LoginAttemptWritePort,
      useFactory: (
        runtime: DatabaseRuntime,
        statements: PinnedLoginAttemptStatements,
      ): LoginAttemptWritePort => new PostgresLoginAttemptWrite(runtime.pool, statements),
      inject: [DatabaseRuntime, PinnedLoginAttemptStatements],
    },
    {
      provide: PinnedSecurityDenialStatement,
      useFactory: (): PinnedSecurityDenialStatement => new PinnedSecurityDenialStatement(),
    },
    { provide: SecurityDenialWriteRegistration, useExisting: PinnedSecurityDenialStatement },
    {
      provide: SecurityDenialWritePort,
      useFactory: (
        runtime: DatabaseRuntime,
        statement: PinnedSecurityDenialStatement,
      ): SecurityDenialWritePort => new PostgresSecurityDenialWrite(runtime.pool, statement),
      inject: [DatabaseRuntime, PinnedSecurityDenialStatement],
    },
    {
      provide: NativeAccountServiceAdmission,
      useFactory: (scopes: ScopeRegistry) => new NativeAccountServiceAdmission(scopes),
      inject: [scopeRegistry],
    },
    {
      provide: TenantAdmissionRegistry,
      useFactory: (v: NativeAccountServiceAdmission) => new TenantAdmissionRegistry(v),
      inject: [NativeAccountServiceAdmission],
    },
    {
      provide: PinnedCredentialLookupStatements,
      useFactory: (): PinnedCredentialLookupStatements => new PinnedCredentialLookupStatements(),
    },
    { provide: LocalCredentialLookupRegistration, useExisting: PinnedCredentialLookupStatements },
    {
      provide: LocalCredentialLookupPort,
      useFactory: (
        runtime: DatabaseRuntime,
        statements: PinnedCredentialLookupStatements,
      ): LocalCredentialLookupPort => new PostgresLocalCredentialLookup(runtime.pool, statements),
      inject: [DatabaseRuntime, PinnedCredentialLookupStatements],
    },
    {
      provide: PinnedSessionLookupStatements,
      useFactory: (): PinnedSessionLookupStatements => new PinnedSessionLookupStatements(),
    },
    { provide: LocalSessionLookupRegistration, useExisting: PinnedSessionLookupStatements },
    {
      provide: LocalSessionLookupPort,
      useFactory: (
        runtime: DatabaseRuntime,
        statements: PinnedSessionLookupStatements,
      ): LocalSessionLookupPort => new PostgresLocalSessionLookup(runtime.pool, statements),
      inject: [DatabaseRuntime, PinnedSessionLookupStatements],
    },
    {
      provide: DatabaseRuntime,
      useFactory: (config: AppConfig): DatabaseRuntime => new DatabaseRuntime(config),
      inject: [AppConfig],
    },
    { provide: scopeRegistry, useFactory: (): ScopeRegistry => new ScopeRegistry() },
    {
      provide: DATABASE,
      useFactory: (registry: ScopeRegistry): TenantDatabase => new TenantDatabase(registry),
      inject: [scopeRegistry],
    },
    {
      provide: TransactionRunner,
      useFactory: (
        runtime: DatabaseRuntime,
        database: ScopeRegistry,
        admission: TenantAdmissionRegistry,
      ): TransactionRunner => new PostgresTransactionRunner(runtime.pool, database, admission),
      inject: [DatabaseRuntime, scopeRegistry, TenantAdmissionRegistry],
    },
    { provide: ReadinessPort, useExisting: DatabaseRuntime },
  ],
  exports: [
    DatabaseRuntime,
    ...platformControlExports,
    IdentityTerminalMutationPort,
    IdentityTerminalMutationRegistration,
    LocalSessionTerminationPort,
    LocalSessionTerminationRegistration,
    BootstrapControlPort,
    BootstrapControlRegistration,
    LocalSessionActivationPort,
    LocalSessionActivationRegistration,
    LoginAttemptWritePort,
    LoginAttemptWriteRegistration,
    SecurityDenialWritePort,
    SecurityDenialWriteRegistration,
    TenantAdmissionRegistry,
    NativeAccountServiceAdmission,
    DATABASE,
    TransactionRunner,
    ReadinessPort,
    LocalSessionLookupRegistration,
    LocalSessionLookupPort,
    LocalCredentialLookupPort,
    LocalCredentialLookupRegistration,
  ],
})
export class DatabaseModule {}

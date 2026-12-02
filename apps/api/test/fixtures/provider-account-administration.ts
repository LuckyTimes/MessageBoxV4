import { mkdir, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { VersioningType, type INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module.js';
import { AppConfig } from '../../src/platform/config/app-config.js';
import { DomainExceptionFilter } from '../../src/platform/http/errors.js';
import { StructuredLogger } from '../../src/platform/logging/logger.js';
import { registerContactBodyParsers } from '../../src/modules/messaging/index.js';
import type {
  AccountProvider,
  ProviderAccount,
} from '../../src/modules/connections/domain/provider-accounts.js';
import {
  openProviderAccountResourceFixture,
  type ProviderAccountResourceFixture,
} from './provider-account-resource.js';
import type { AccessScenario } from './access.js';
import {
  ProviderAccountLifecycleHttpServer,
  prepareSessionCsrf,
  type Hold,
} from './provider-account-administration-http.js';
import { ProviderCapabilitiesFacade } from '../../src/modules/connections/application/provider-contract.js';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
} from '../../src/modules/identity/index.js';
import { TransactionRunner } from '../../src/platform/database/transaction-runner.js';
import type { TransactionScope, LockPlan } from '../../src/platform/database/transaction-scope.js';
export interface HttpAccount {
  readonly scenario: AccessScenario;
  readonly owner: AccessScenario;
  readonly account: ProviderAccount;
}
export class ProviderAccountAdministrationFixture {
  readonly native = new ProviderAccountLifecycleHttpServer();
  private readonly knownAccounts = new Map<string, string>();
  readonly methods = this.native.methods;
  readonly modes = this.native.modes;
  app: INestApplication | undefined;
  private closing: Promise<void> | undefined;
  origin = '';
  private applicationClosed = false;
  private nativeClosed = false;
  constructor(
    readonly resources: ProviderAccountResourceFixture,
    private readonly suite: 'administration' | 'lifecycle',
  ) {}
  startNative(): Promise<void> {
    return this.native.start();
  }
  hold(id: string): Hold {
    return this.native.hold(id);
  }
  release(id: string): void {
    this.native.release(id);
  }
  get capabilities(): ProviderCapabilitiesFacade {
    if (!this.app) throw new Error('Application missing');
    return this.app.get(ProviderCapabilitiesFacade);
  }
  async rootRun<T>(
    account: HttpAccount,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
  ): Promise<T> {
    const app = this.app;
    if (!app) throw new Error('Application missing');
    const authentication = app.get(LocalAuthenticationFacade);
    const proof = await app.get(LocalCookieAuthenticationFacade).verify({
      cookie: 'mb_session=' + account.scenario.cookie,
      authorization: undefined,
    });
    const binding = authentication.resolve(proof);
    return app.get(TransactionRunner).run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
          {
            rank: 20,
            namespace: 'connections-account',
            tenantId: binding.tenantId,
            resourceId: account.account.id,
            mode: 'shared',
          },
        ],
      },
      (scope) => work(scope, proof),
    );
  }
  async startApplication(): Promise<void> {
    const values = this.environment();
    const old = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
    Object.assign(process.env, values);
    try {
      this.app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    } finally {
      for (const [key, value] of old) {
        if (value === undefined) Reflect.deleteProperty(process.env, key);
        else process.env[key] = value;
      }
    }
    const app = this.app;
    const config = app.get(AppConfig);
    const filter = app.get(DomainExceptionFilter);
    const logger = app.get(StructuredLogger);
    app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
      const correlationId = filter.assignCorrelation(request);
      logger.observeHttp(response, correlationId, () => filter.errorCode(request));
      next();
    });
    app.useGlobalFilters(filter);
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.enableCors({ origin: [...config.corsOrigins] });
    registerContactBodyParsers(app);
    app.enableShutdownHooks();
  }
  async listenApplication(): Promise<void> {
    const app = this.app;
    if (!app) throw new Error('Application missing');
    await app.listen(0, '127.0.0.1');
    this.origin = await app.getUrl();
  }
  private environment(): Record<string, string> {
    return {
      NODE_ENV: 'test',
      DATABASE_URL: this.resources.accounts.access.database.runtimeUrl,
      LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
      LOCAL_AUTH_PUBLIC_ORIGIN: 'http://127.0.0.1',
      LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
      HISTORY_CURSOR_KEY: randomBytes(32).toString('base64url'),
      MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS: JSON.stringify(this.native.connectors()),
    };
  }
  async seed(
    provider: AccountProvider = 'telegram',
    role: 'tenant_admin' | 'manager' = 'tenant_admin',
  ): Promise<HttpAccount> {
    const scenario = await this.resources.seed(role);
    await prepareSessionCsrf(this.resources.accounts.access.database.admin, scenario);
    const owner = role === 'manager' ? await this.resources.controller(scenario) : scenario;
    const account = await this.resources.accounts.create(owner);
    this.knownAccounts.set(account.id, account.tenantId);
    await this.setNative(owner, account.id, { provider, connected: true });
    this.modes.set(account.id, 'ok');
    const current = await this.resources.accounts.read(owner, account.id);
    if (!current) throw new Error('Own fixture account missing');
    return { scenario, owner, account: current };
  }
  /** Synthetic storage fact/fault under real D13 fences; not a production rebind writer. */
  async setNative(
    scenario: AccessScenario,
    id: string,
    input: {
      provider?: AccountProvider;
      connected: boolean | null;
      bound?: boolean;
      credentialRef?: string;
    },
  ): Promise<void> {
    const services = this.resources.accounts.access.services;
    const proof = await services.authentication.verifyCookie(scenario.cookie);
    const binding = services.authentication.resolve(proof);
    if (
      binding.tenantId !== scenario.tenantId ||
      this.knownAccounts.get(id) !== binding.tenantId ||
      !this.resources.knownTenants().includes(binding.tenantId)
    )
      throw new Error('UNKNOWN_FIXTURE_ACCOUNT');
    const native =
      input.bound === false ? null : JSON.stringify(this.native.binding(id, input.credentialRef));
    const locks: LockPlan = [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: binding.tenantId,
        resourceId: binding.tenantId,
        mode: 'shared',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId: binding.tenantId,
        resourceId: id,
        mode: 'exclusive',
      },
    ];
    await services.runner.run(
      { admission: proof, operationId: randomUUID(), locks },
      async (scope) => {
        for (const lock of locks) services.runner.assertActive(scope, lock);
        const result = await this.resources.accounts.access.database.admin.query(
          'UPDATE connections.accounts SET provider=$1, native_binding=$2::jsonb, native_connected=$3 WHERE tenant_id=$4::uuid AND id=$5::uuid',
          [input.provider ?? 'telegram', native, input.connected, binding.tenantId, id],
        );
        if (result.rowCount !== 1) throw new Error('OWN_FIXTURE_ROW_MISSING');
        for (const lock of locks) services.runner.assertActive(scope, lock);
      },
    );
  }
  request(
    account: HttpAccount,
    options: {
      id?: string;
      suffix?: string;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {},
  ): Promise<Response> {
    return fetch(
      this.origin +
        '/api/v1/provider-accounts/' +
        (options.id ?? account.account.id) +
        '/capabilities' +
        (options.suffix ?? ''),
      {
        headers: { Cookie: 'mb_session=' + account.scenario.cookie, ...options.headers },
        ...(options.signal ? { signal: options.signal } : {}),
      },
    );
  }
  closeApplication(): Promise<void> {
    this.closing ??= this.stopApplication();
    return this.closing;
  }
  private async stopApplication(): Promise<void> {
    this.native.releaseAll();
    try {
      await this.app?.close();
      this.applicationClosed = true;
    } finally {
      this.app = undefined;
      await this.native.close();
      this.nativeClosed = true;
    }
  }
  async closeData(): Promise<void> {
    const knownTenantIds = this.resources.knownTenants();
    const appClosed = await this.closeApplication().then(
      () => true,
      () => false,
    );
    const resourcesClosed = await this.resources.close().then(
      () => true,
      () => false,
    );
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-045/finish-20261113/remaining/runtime/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    await writeFile(
      new URL('cleanup-' + this.suite + '-' + randomUUID() + '.json', directory),
      JSON.stringify(
        {
          suite: this.suite,
          at: new Date().toISOString(),
          pid: process.pid,
          knownTenantIds,
          applicationStarted: this.origin !== '',
          applicationClosed: this.applicationClosed,
          nativeClosed: this.nativeClosed,
          applicationAndNativeCloseSucceeded: appClosed,
          resourcesClosed,
          tables: this.resources.cleanupRows,
          nativeMethods: this.methods,
          failureCodes: [
            ...(appClosed ? [] : ['APPLICATION_OR_NATIVE_CLOSE_FAILED']),
            ...(resourcesClosed ? [] : ['RESOURCE_CLOSE_OR_OBSERVER_FAILED']),
          ],
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx', mode: 0o600 },
    );
    if (!appClosed || !resourcesClosed) throw new Error('P3_CLEANUP_FAILED');
  }
}
export async function openProviderAccountAdministrationFixture(
  suite: unknown,
): Promise<ProviderAccountAdministrationFixture> {
  const label = z.enum(['administration', 'lifecycle']).parse(suite);
  return new ProviderAccountAdministrationFixture(
    await openProviderAccountResourceFixture(),
    label,
  );
}

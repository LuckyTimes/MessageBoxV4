import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Module,
  NotFoundException,
  Req,
  VersioningType,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { AppModule } from '../../dist/app.module.js';
import { DatabaseModule } from '../../dist/platform/database/database.module.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import {
  AccessModule,
  AccessFacade,
  TenantInfrastructureFacade,
  TenantInfrastructureRegistration,
} from '../../dist/modules/access/index.js';
import {
  IdentityModule,
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
} from '../../dist/modules/identity/index.js';

const routeAuthority = Symbol('fixture-route-authority');
const control = z
  .object({
    id: z.string().uuid(),
    command: z.enum(['start', 'register', 'stats']),
    payload: z.unknown(),
  })
  .strict();
const registration = z
  .object({
    tenantId: z.uuid(),
    actorUserId: z.uuid(),
    accountId: z.uuid(),
  })
  .strict();
const routeParams = z
  .object({
    provider: z.enum(['telegram', 'whatsapp', 'max']),
    accountId: z.uuid(),
  })
  .strict();
const resources = new Map();
const contexts = new WeakMap();
let app;
let issuer;
let resolutions = 0;

function reference(tenantId, actorUserId, accountId) {
  return tenantId + ':' + actorUserId + ':' + accountId;
}
function requestLocks(binding, accountId) {
  return [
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
      resourceId: accountId,
      mode: 'shared',
    },
  ];
}
const owner = {
  bindIssuer(value) {
    if (issuer) throw new Error('Fixture issuer already registered');
    issuer = value;
  },
  async requireCurrent(scope, ref, use) {
    const authority = app.get(routeAuthority);
    const context = contexts.get(scope);
    if (!context) throw new NotFoundException();
    await authority.access.currentProjection(scope, context);
    const binding = authority.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const record = resources.get(ref);
    if (
      !record ||
      record.tenantId !== binding.tenantId ||
      record.actorUserId !== binding.actorId ||
      use !== 'read'
    )
      throw new NotFoundException();
    authority.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: record.accountId,
      mode: 'shared',
    });
    return record;
  },
};

class FixtureInfrastructureController {
  constructor(authority, infrastructure) {
    this.authority = authority;
    this.infrastructure = infrastructure;
  }
  async get(request) {
    const proof = await this.authority.cookies.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    const parsed = routeParams.safeParse(request.params);
    if (
      !parsed.success ||
      Object.keys(request.query).length ||
      Object.keys(request.body ?? {}).length
    )
      throw new BadRequestException();
    const binding = this.authority.authentication.resolve(proof);
    const params = parsed.data;
    const ref = reference(binding.tenantId, binding.actorId, params.accountId);
    if (params.provider !== 'telegram' || !resources.has(ref)) throw new NotFoundException();
    return this.authority.transactions.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: requestLocks(binding, params.accountId),
      },
      async (scope) => {
        const context = await this.authority.access.resolveCurrentContext(scope, {
          kind: 'local_cookie',
          proof,
        });
        contexts.set(scope, context);
        const facts = await owner.requireCurrent(scope, ref, 'read');
        if (!issuer) throw new NotFoundException();
        const resource = issuer.issue(scope, ref, facts);
        const handle = await this.infrastructure.resolve(scope, context, resource, {
          kind: 'cache',
          localId: facts.localId,
          use: 'read',
        });
        const checked = await this.infrastructure.revalidate(scope, handle);
        resolutions += 1;
        return { accepted: true, provider: checked.provider, accountId: checked.accountId };
      },
    );
  }
}
Inject(routeAuthority)(FixtureInfrastructureController, undefined, 0);
Inject(TenantInfrastructureFacade)(FixtureInfrastructureController, undefined, 1);
const getDescriptor = Object.getOwnPropertyDescriptor(
  FixtureInfrastructureController.prototype,
  'get',
);
if (!getDescriptor) throw new Error('Missing fixture controller method');
Req()(FixtureInfrastructureController.prototype, 'get', 0);
Get(':provider/:accountId')(FixtureInfrastructureController.prototype, 'get', getDescriptor);
Controller({ path: '__fixture/tenant-infrastructure', version: '1' })(
  FixtureInfrastructureController,
);

class FixtureInfrastructureModule {
  onModuleInit() {
    if (!app || !issuer) throw new Error('Fixture composition not initialized');
  }
}
Module({
  imports: [AppModule, AccessModule, IdentityModule, DatabaseModule],
  controllers: [FixtureInfrastructureController],
  providers: [
    {
      provide: routeAuthority,
      inject: [
        LocalCookieAuthenticationFacade,
        LocalAuthenticationFacade,
        TransactionRunner,
        AccessFacade,
      ],
      useFactory: (cookies, authentication, transactions, access) => ({
        cookies,
        authentication,
        transactions,
        access,
      }),
    },
  ],
})(FixtureInfrastructureModule);

async function start() {
  if (app) throw new Error('Fixture already started');
  app = await NestFactory.create(FixtureInfrastructureModule, {
    logger: false,
    abortOnError: false,
  });
  const infrastructure = app.get(TenantInfrastructureFacade);
  const registrationPort = app.get(TenantInfrastructureRegistration);
  if (
    infrastructure !== registrationPort ||
    infrastructure !== app.select(AccessModule).get(TenantInfrastructureFacade, { strict: true })
  )
    throw new Error('Fixture DI identity mismatch');
  registrationPort.registerProducer(owner);
  const filter = app.get(DomainExceptionFilter);
  const logger = app.get(StructuredLogger);
  app.use((request, response, next) => {
    const correlationId = filter.assignCorrelation(request);
    logger.observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  registerContactBodyParsers(app);
  await app.listen(0, '127.0.0.1');
  return { origin: await app.getUrl() };
}
function register(payload) {
  if (!app) throw new Error('Fixture not started');
  const value = registration.parse(payload);
  const ref = reference(value.tenantId, value.actorUserId, value.accountId);
  if (resources.has(ref)) throw new Error('Fixture resource already registered');
  resources.set(
    ref,
    Object.freeze({
      ...value,
      namespaceId: value.tenantId,
      provider: 'telegram',
      accountGeneration: 1,
      configRevision: 1,
      resourceRevision: 1,
      projectionScope: 'fixture-current-projection-v1',
      kind: 'cache',
      localId: 'same/local/../resource',
      use: 'read',
    }),
  );
}
async function dispatch(input) {
  if (input.command === 'start') return start();
  if (input.command === 'register') {
    register(input.payload);
    return {};
  }
  return { resolutions };
}
process.on('message', (message) => {
  const parsed = control.safeParse(message);
  if (!parsed.success) return;
  const input = parsed.data;
  dispatch(input).then(
    (result) => {
      process.send?.({ id: input.id, type: 'ok', ...result });
    },
    () => {
      process.send?.({ id: input.id, type: 'error', code: 'FIXTURE_CONTROL_FAILED' });
    },
  );
});
process.on('SIGTERM', () => {
  Promise.resolve(app?.close()).then(
    () => {
      process.exit(0);
    },
    () => {
      process.exit(1);
    },
  );
});

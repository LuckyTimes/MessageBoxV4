import { ListMembershipsUseCase } from '../../src/modules/administration/application/list-memberships.use-case.js';
import { createDirectoryUseCase } from '../fixtures/membership-http.js';
import 'reflect-metadata';
import type { IncomingMessage } from 'node:http';
import { Module, VersioningType, type INestApplication } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxMembershipResponse, MessageBoxApiError } from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { DomainExceptionFilter } from '#platform/http/errors';
import {
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { MembershipHttpUseCase } from '../../src/modules/administration/application/membership-http.use-case.js';
import { MembershipMutationRouting } from '../../src/modules/administration/application/membership-mutation-routing.js';
import {
  openSelfWorkflowFixture,
  createMembershipCommands,
} from '../fixtures/membership-self-mutation-fault.js';
import { terminalOrigin } from '../fixtures/local-membership-terminal-session.js';
import { MembershipsController } from '../../src/modules/administration/presentation/memberships.controller.js';
let fixture: AccessFixture;
let selfFixture: Awaited<ReturnType<typeof openSelfWorkflowFixture>>;
let app: INestApplication;
let endpoint: string;
const publicOrigin = terminalOrigin;
const tenants: string[] = [];
const correlations: string[] = [];
function realAuthentication() {
  const statements = new PinnedSessionLookupStatements();
  const reader = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(fixture.database.pool, statements),
    statements,
    fixture.services.database,
  );
  return new CurrentLocalCookieAuthentication(
    fixture.services.authentication,
    reader,
    new AppConfig({
      NODE_ENV: 'test',
      DATABASE_URL: fixture.database.runtimeUrl,
      PORT: 3000,
      CORS_ORIGINS: '',
      LOCAL_AUTH_PUBLIC_ORIGIN: publicOrigin,
    }),
  );
}

let initialized = false;
class MembershipHttpFixture {
  onModuleInit(): void {
    initialized = true;
  }
}
Module({
  controllers: [MembershipsController],
  providers: [
    {
      provide: AppConfig,
      useFactory: () =>
        new AppConfig({
          NODE_ENV: 'test',
          DATABASE_URL: fixture.database.runtimeUrl,
          PORT: 3000,
          CORS_ORIGINS: '',
          LOCAL_AUTH_PUBLIC_ORIGIN: publicOrigin,
        }),
    },
    {
      provide: ListMembershipsUseCase,
      useFactory: () => createDirectoryUseCase(fixture, realAuthentication()),
    },
    {
      provide: MembershipHttpUseCase,
      useFactory: () =>
        new MembershipHttpUseCase(
          new MembershipMutationRouting(
            realAuthentication(),
            fixture.services.authentication,
            selfFixture.useCase,
          ),
          fixture.services.runner,
          createMembershipCommands(fixture),
        ),
    },
    {
      provide: DomainExceptionFilter,
      useFactory: (adapter: HttpAdapterHost) => new DomainExceptionFilter(adapter),
      inject: [HttpAdapterHost],
    },
  ],
})(MembershipHttpFixture);
beforeAll(async () => {
  fixture = await openAccessFixture();
  selfFixture = await openSelfWorkflowFixture();
  app = await NestFactory.create(MembershipHttpFixture, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  app.use((request: IncomingMessage, _response: unknown, next: () => void) => {
    correlations.push(filter.assignCorrelation(request));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  await app.listen(0, '127.0.0.1');
  endpoint = (await app.getUrl()) + '/api/v1/memberships';
  expect(initialized).toBe(true);
});
afterAll(async () => {
  await app.close();
  await selfFixture.close();
  await fixture.database.admin.query(
    'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.close();
});
async function seed(manager = false) {
  const scenario = await fixture.seed({
    role: manager ? 'manager' : 'tenant_admin',
    actorOwner: !manager,
  });
  tenants.push(scenario.tenantId);
  const csrf = deriveLocalSessionCsrf(scenario.cookie);
  await fixture.database.admin.query(
    'UPDATE identity.local_auth_sessions SET csrf_hash=$2 WHERE id=$1',
    [scenario.sessionId, hashLocalCsrf(csrf)],
  );
  return { ...scenario, csrf };
}
type Scenario = Awaited<ReturnType<typeof seed>>;
function headers(scenario: Scenario): Record<string, string> {
  return {
    'content-type': 'application/json',
    cookie: 'mb_session=' + scenario.cookie,
    origin: publicOrigin,
    'x-csrf-token': scenario.csrf,
  };
}
const input = {
  email: 'new@example.test',
  name: 'Synthetic member',
  role: 'manager',
  password: 'synthetic-new-password',
  groupIds: [],
  policy: { mode: 'selected', accountIds: [] },
};
function post(scenario: Scenario, body: unknown = input, override: Record<string, string> = {}) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { ...headers(scenario), ...override },
    body: JSON.stringify(body),
  });
}
function patch(scenario: Scenario, userId: string, body: unknown) {
  return fetch(endpoint + '/' + userId, {
    method: 'PATCH',
    headers: headers(scenario),
    body: JSON.stringify(body),
  });
}
async function intents(scenario: Scenario): Promise<number> {
  const rows = await fixture.database.admin.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM identity.change_intents WHERE tenant_id=$1',
    [scenario.tenantId],
  );
  return rows.rows[0]?.count ?? -1;
}
it('creates via real HTTP admission and records only safe fields with server correlation', async () => {
  const scenario = await seed();
  const reply = await post(scenario, input, { 'x-correlation-id': 'forged-client' });
  expect(reply.status).toBe(201);
  expect(reply.headers.get('cache-control')).toBe('no-store');
  const result = MessageBoxMembershipResponse.parse(await reply.json());
  expect(result).toMatchObject({
    email: input.email,
    name: input.name,
    role: 'manager',
    enabled: true,
    hasOwnerGrant: false,
    configVersion: '1',
  });
  const audit = await fixture.database.admin.query<{ correlation_id: string; action: string }>(
    'SELECT correlation_id,action FROM audit.events WHERE tenant_id=$1',
    [scenario.tenantId],
  );
  expect(audit.rows).toEqual([{ correlation_id: correlations.at(-1), action: 'admin.change' }]);
  expect(await intents(scenario)).toBe(1);
});
it('updates the path target and rejects a stale version without changing it again', async () => {
  const scenario = await seed();
  const first = await patch(scenario, scenario.targetId, {
    expectedConfigVersion: '1',
    name: 'Changed',
  });
  expect(first.status).toBe(200);
  expect(MessageBoxMembershipResponse.parse(await first.json()).configVersion).toBe('2');
  const stale = await patch(scenario, scenario.targetId, {
    expectedConfigVersion: '1',
    name: 'Stale',
  });
  expect(stale.status).toBe(409);
  expect(MessageBoxApiError.parse(await stale.json()).error.code).toBe('VERSION_CONFLICT');
  expect(await intents(scenario)).toBe(1);
});
const invalidMutationHeaders: readonly Record<string, string>[] = [
  { 'x-csrf-token': '' },
  { origin: 'https://foreign.example.invalid' },
  { authorization: 'Bearer synthetic' },
  { cookie: '' },
];
it.each(invalidMutationHeaders)(
  'denies invalid HTTP mutation authority vector %# before persistence',
  async (override) => {
    const scenario = await seed();
    const reply = await post(scenario, input, override);
    expect([401, 403]).toContain(reply.status);
    expect(await intents(scenario)).toBe(0);
  },
);
it('denies a real manager session despite valid mutation CSRF', async () => {
  const scenario = await seed(true);
  expect((await post(scenario)).status).toBe(403);
  expect(await intents(scenario)).toBe(0);
});
it('denies a foreign path target without exposing its current version', async () => {
  const scenario = await seed();
  const other = await seed();
  const reply = await patch(scenario, other.targetId, {
    expectedConfigVersion: '1',
    name: 'Foreign',
  });
  expect(reply.status).toBe(403);
  expect(MessageBoxApiError.parse(await reply.json()).error.code).toBe('ACCESS_DENIED');
  expect(await intents(scenario)).toBe(0);
});
it('rejects group editing and body target override in the membership-only API', async () => {
  const scenario = await seed();
  expect(
    (await patch(scenario, scenario.targetId, { expectedConfigVersion: '1', groupIds: [] })).status,
  ).toBe(400);
  expect(
    (
      await patch(scenario, scenario.targetId, {
        expectedConfigVersion: '1',
        userId: scenario.actorId,
      })
    ).status,
  ).toBe(400);
  expect(await intents(scenario)).toBe(0);
});
it('rolls back new identity when nonempty selected-account authority is unavailable', async () => {
  const scenario = await seed();
  const reply = await post(scenario, {
    ...input,
    policy: { mode: 'selected', accountIds: ['11111111-1111-4111-8111-111111111111'] },
  });
  expect(reply.status).toBe(422);
  expect(await intents(scenario)).toBe(0);
});
it('returns conflict for duplicate normalized email without a second creation', async () => {
  const scenario = await seed();
  expect((await post(scenario)).status).toBe(201);
  expect((await post(scenario, { ...input, email: 'NEW@example.test' })).status).toBe(409);
  expect(await intents(scenario)).toBe(1);
});

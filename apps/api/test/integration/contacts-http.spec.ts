import { contactGroupGrants } from '../fixtures/contact-group-grants.js';
import { createContactMutation } from '../fixtures/contact-mutation.js';
import { GetContactDetailsUseCase } from '../../src/modules/messaging/application/get-contact-details.use-case.js';
import { createContactDetailsUseCase } from '../fixtures/contact-details-http.js';
import { ListContactsUseCase } from '../../src/modules/messaging/application/list-contacts.use-case.js';
import { ListContactsOperation } from '../../src/modules/messaging/application/list-contacts.operation.js';
import { PostgresContactListRepository } from '../../src/modules/messaging/infrastructure/persistence/contact-list.query.js';
import { EncryptedListCursor } from '../../src/modules/messaging/infrastructure/list-cursor.adapter.js';
import 'reflect-metadata';
import type { IncomingMessage } from 'node:http';
import { Module, VersioningType, type INestApplication } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxCreatedContactResponse } from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { DomainExceptionFilter } from '#platform/http/errors';
import {
  PinnedSessionLookupStatements,
  PostgresLocalSessionLookup,
} from '#platform/database/control-operation.adapter';
import { DialogActionCredentials } from '../../src/modules/messaging/application/private-delivery-credentials.js';
import { registerContactBodyParsers } from '#modules/messaging';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import { DrizzleLocalAuthRepository } from '../../src/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { DrizzleContactRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-contact.repository.js';
import { CreateContactOperation } from '../../src/modules/messaging/application/create-contact.operation.js';
import { CreateContactUseCase } from '../../src/modules/messaging/application/create-contact.use-case.js';
import { ContactsController } from '../../src/modules/messaging/presentation/contacts.controller.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';

let fixture: AccessFixture;
let app: INestApplication;
let endpoint: string;
const publicOrigin = 'https://contacts.example.invalid';
const tenants: string[] = [];
const correlations: string[] = [];
function realAuthentication(): Pick<DialogActionCredentials, 'verifyWorkspace'> {
  const statements = new PinnedSessionLookupStatements();
  const reader = new DrizzleLocalAuthRepository(
    new PostgresLocalSessionLookup(fixture.database.pool, statements),
    statements,
    fixture.services.database,
  );
  const cookies = new CurrentLocalCookieAuthentication(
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
  return {
    verifyWorkspace: ({ headers: { cookie, authorization } }) =>
      cookies.verify({ cookie, authorization }),
  };
}
function realCreation() {
  const services = fixture.services;
  const groups = contactGroupGrants(services);
  const repository = new DrizzleContactRepository(services.runner, services.database);
  const audit = new RecordEventUseCase(
    services.runner,
    new DrizzleAuditRepository(services.database),
  );
  return new CreateContactUseCase(
    createContactMutation(fixture),
    services.runner,
    new CreateContactOperation(services.facade, groups, repository, audit),
  );
}
function realListing() {
  const services = fixture.services;
  return new ListContactsUseCase(
    services.authentication,
    services.runner,
    new ListContactsOperation(
      services.facade,
      services.read,
      new PostgresContactListRepository(services.runner, services.database, services.read),
      new EncryptedListCursor(
        new AppConfig({
          NODE_ENV: 'test',
          DATABASE_URL: fixture.database.runtimeUrl,
          PORT: 3000,
          CORS_ORIGINS: '',
        }),
      ),
    ),
  );
}
let initialized = false;
class ContactsHttpFixture {
  onModuleInit(): void {
    initialized = true;
  }
}
Module({
  controllers: [ContactsController],
  providers: [
    { provide: DialogActionCredentials, useFactory: realAuthentication },
    { provide: CreateContactUseCase, useFactory: realCreation },
    { provide: ListContactsUseCase, useFactory: realListing },
    { provide: GetContactDetailsUseCase, useFactory: () => createContactDetailsUseCase(fixture) },
    {
      provide: DomainExceptionFilter,
      useFactory: (adapter: HttpAdapterHost) => new DomainExceptionFilter(adapter),
      inject: [HttpAdapterHost],
    },
  ],
})(ContactsHttpFixture);
beforeAll(async () => {
  fixture = await openAccessFixture();
  app = await NestFactory.create(ContactsHttpFixture, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  app.use((request: IncomingMessage, _response: unknown, next: () => void) => {
    correlations.push(filter.assignCorrelation(request));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  registerContactBodyParsers(app);
  await app.listen(0, '127.0.0.1');
  endpoint = (await app.getUrl()) + '/api/v1/contacts';
  expect(initialized).toBe(true);
});
afterAll(async () => {
  await app.close();
  await fixture.database.admin.query(
    'DELETE FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.database.admin.query(
    'DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.close();
});
async function seed() {
  const scenario = await fixture.seed();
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
function post(
  scenario: Scenario,
  override: Record<string, string> = {},
  body: unknown = { display_name: ' HTTP contact ', phones: ['+123'] },
) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { ...headers(scenario), ...override },
    body: JSON.stringify(body),
  });
}
async function noWrites(scenario: Scenario) {
  const result = await fixture.database.admin.query<{
    contacts: number;
    subjects: number;
    audits: number;
  }>(
    'SELECT (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts, (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects, (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audits',
    [scenario.tenantId],
  );
  expect(result.rows).toEqual([{ contacts: 0, subjects: 0, audits: 0 }]);
}
it('creates through actual HTTP, CSRF, admission, Access and database, with same-server-correlation audit', async () => {
  const scenario = await seed();
  const response = await post(
    scenario,
    { 'x-correlation-id': 'untrusted-client-value' },
    {
      display_name: ' HTTP contact ',
      phones: ['+123', { extra: [null, true] }],
      tenantId: 'foreign',
      role: 'admin',
      binding_unassigned: true,
    },
  );
  const body = MessageBoxCreatedContactResponse.parse(await response.json());
  expect(response.status).toBe(201);
  expect(body).toMatchObject({
    display_name: 'HTTP contact',
    phones: ['+123', { extra: [null, true] }],
    identities: [],
  });
  const audit = await fixture.database.admin.query<{
    actor_id: string;
    entity_id: string;
    correlation_id: string;
    action: string;
  }>('SELECT actor_id,entity_id,correlation_id,action FROM audit.events WHERE tenant_id=$1', [
    scenario.tenantId,
  ]);
  expect(audit.rows).toEqual([
    {
      actor_id: scenario.actorId,
      entity_id: body.id,
      correlation_id: correlations.at(-1),
      action: 'contact.create',
    },
  ]);
});
it('rejects a missing mutation CSRF token before any writes', async () => {
  const scenario = await seed();
  const requestHeaders = headers(scenario);
  delete requestHeaders['x-csrf-token'];
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: requestHeaders,
    body: JSON.stringify({ display_name: 'Denied', phones: [] }),
  });
  expect(response.status).toBe(403);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('ACCESS_DENIED');
  await noWrites(scenario);
});
it('rejects another session CSRF token despite a valid cookie', async () => {
  const scenario = await seed();
  const other = await seed();
  const response = await post(scenario, { 'x-csrf-token': other.csrf });
  expect(response.status).toBe(403);
  await noWrites(scenario);
});
it('rejects a foreign origin even with a correct CSRF token', async () => {
  const scenario = await seed();
  const response = await post(scenario, { origin: 'https://foreign.example.invalid' });
  expect(response.status).toBe(403);
  await noWrites(scenario);
});
it('rejects duplicate mb_session cookies rather than selecting one', async () => {
  const scenario = await seed();
  const response = await post(scenario, {
    cookie: 'mb_session=' + scenario.cookie + '; mb_session=' + scenario.cookie,
  });
  expect(response.status).toBe(403);
  await noWrites(scenario);
});
it('rejects bearer credentials rather than falling back to a valid local cookie', async () => {
  const scenario = await seed();
  const response = await post(scenario, { authorization: 'Bearer invalid' });
  expect(response.status).toBe(403);
  await noWrites(scenario);
});
it('rejects a foreign group after authenticating the actual HTTP mutation', async () => {
  const scenario = await seed();
  const response = await post(
    scenario,
    {},
    { display_name: 'Denied', phones: [], group_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
  );
  expect(response.status).toBe(403);
  await noWrites(scenario);
});
it('rejects invalid contact transport data with a safe validation envelope', async () => {
  const scenario = await seed();
  const response = await post(scenario, {}, { display_name: 'Denied', phones: 'not-an-array' });
  expect(response.status).toBe(400);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('VALIDATION_FAILED');
  await noWrites(scenario);
});
it('does not accept a revoked session even when its CSRF derivation matches', async () => {
  const scenario = await seed();
  await fixture.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE id=$1',
    [scenario.sessionId],
  );
  const response = await post(scenario);
  expect(response.status).toBe(401);
  await noWrites(scenario);
});

import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import { compiledSelfClosure } from '../fixtures/membership-self-mutation.js';

const script = `
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Module, VersioningType } from '@nestjs/common';
import { NestFactory, HttpAdapterHost } from '@nestjs/core';
import { AppModule } from './dist/app.module.js';
import { ConfigModule } from './dist/platform/config/config.module.js';
import { AppConfig } from './dist/platform/config/app-config.js';
import { TransactionRunner } from './dist/platform/database/transaction-runner.js';
import { DomainExceptionFilter } from './dist/platform/http/errors.js';
import { LocalAuthenticationFacade } from './dist/modules/identity/index.js';
import * as boundary from './dist/modules/access/index.js';
const configuration = once(process, 'message');
process.send('configuration-ready');
const [input] = await configuration;
Module({ providers: [{ provide: AppConfig, useValue: new AppConfig({
  NODE_ENV: 'test', DATABASE_URL: input.runtimeUrl, PORT: 3000, CORS_ORIGINS: ''
}) }], exports: [AppConfig] })(ConfigModule);
const app = await NestFactory.create(AppModule, {
  logger: false, abortOnError: false,
});
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalFilters(new DomainExceptionFilter(app.get(HttpAdapterHost)));
  await app.listen(0, '127.0.0.1');
try {
  const facade = app.get(boundary.IntegrationScopeFacade);
  const registration = app.get(boundary.IntegrationScopeRegistration);
  assert.equal(facade, registration);
  assert.equal('CurrentIntegrationScope' in boundary, false);
  const authentication = app.get(LocalAuthenticationFacade);
  const proof = await authentication.verifyCookie(input.cookie);
  const runner = app.get(TransactionRunner);
  await runner.run({
    admission: proof, operationId: 'integration-default-di',
    locks: [{ rank: 10, namespace: 'tenant-authority', tenantId: input.tenantId,
      resourceId: input.tenantId, mode: 'shared' }],
  }, async (scope) => {
    const access = app.get(boundary.AccessFacade);
    const context = await access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const current = await access.currentProjection(scope, context);
    assert.equal(current.role, 'manager');
    const readPlan = await app.get(boundary.AccessReadFacade).create(scope, context);
    await assert.rejects(facade.authorize(scope, {}, {
      operation: 'session_replay', method: 'READ', pathTemplate: 'session_replay',
      subjectId: input.tenantId, messageIds: [],
    }, { readPlan, resourcePermission: {} }), { code: 'ACCESS_DENIED' });
  });
  const endpoint = await app.getUrl() + '/api/v1/access/current';
  const headers = { cookie: 'mb_session=' + input.cookie };
  const response = await fetch(endpoint + '?role=tenant_admin&tenantId=00000000-0000-4000-8000-000000000000', { headers });
  assert.equal(response.status, 200);
  const projection = await response.json();
  assert.equal(projection.role, 'manager');
  assert.deepEqual(projection.groupIds, []);
  assert.equal(projection.hasOwnerGrant, false);
  assert.equal('tenantId' in projection, false);
  assert.equal((await fetch(endpoint, { headers: { ...headers, authorization: 'Bearer unsupported' } })).status, 403);
  const revoked = once(process, 'message');
  process.send('revoke-current');
  await revoked;
  assert.equal((await fetch(endpoint, { headers })).status, 401);
  process.send({ sameInstance: true, publicConcreteExport: false,
    currentLocalActor: true, foreignProofDenied: true,
    currentHttpProjection: true, noBearerFallback: true, revokedHttpDenied: true });
} finally {
  await app.close();
  process.disconnect();
}
`;
const probeSchema = z.object({
  sameInstance: z.literal(true),
  publicConcreteExport: z.literal(false),
  currentLocalActor: z.literal(true),
  foreignProofDenied: z.literal(true),
  currentHttpProjection: z.literal(true),
  noBearerFallback: z.literal(true),
  revokedHttpDenied: z.literal(true),
});
type Probe = z.infer<typeof probeSchema>;
let fixture: AccessFixture;
let probe: Probe;
let before: Record<string, string>;
const cache = '.cache/messagebox-v4/MB4-027/original-session-purpose-20261116/http-';
function respond(
  child: ChildProcess,
  record: AccessScenario,
  message: unknown,
  reject: (error: Error) => void,
): boolean {
  if (message === 'configuration-ready') {
    child.send({
      runtimeUrl: fixture.database.runtimeUrl,
      cookie: record.cookie,
      tenantId: record.tenantId,
    });
    return true;
  }
  if (message === 'revoke-current') {
    void fixture.database.admin
      .query('UPDATE identity.memberships SET enabled=false WHERE id=$1', [record.membershipId])
      .then(() => {
        child.send('revoked');
      })
      .catch(reject);
    return true;
  }
  return false;
}
async function inspect(record: AccessScenario): Promise<Probe> {
  const child = spawn(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  let diagnostic = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    diagnostic += chunk.toString();
  });
  return new Promise<Probe>((resolve, reject) => {
    let result: Probe | undefined;
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('Compiled AppModule DI timed out'));
    }, 20000);
    child.on('message', (message: unknown) => {
      if (respond(child, record, message, reject)) return;
      const parsed = probeSchema.safeParse(message);
      if (parsed.success) result = parsed.data;
      else reject(new Error('Invalid compiled AppModule proof'));
    });
    child.once('error', reject);
    child.once('exit', (code) => {
      clearTimeout(timer);
      if (code === 0 && result) resolve(result);
      else reject(new Error('Compiled AppModule DI failed: ' + diagnostic));
    });
  });
}
beforeAll(async () => {
  before = await compiledSelfClosure();
  await writeFile(cache + 'composition-before.json', JSON.stringify(before));
  fixture = await openAccessFixture();
  const record = await fixture.seed({ role: 'manager', actorOwner: false });
  probe = await inspect(record);
  await writeFile(cache + 'di-probe.json', JSON.stringify(probe));
});
afterAll(async () => {
  await fixture.close();
  const after = await compiledSelfClosure();
  await writeFile(cache + 'composition-after.json', JSON.stringify(after));
  expect(after).toEqual(before);
});
it('resolves the compiled AppModule facade and registration to one private checker instance', () => {
  expect(probe.sameInstance).toBe(true);
  expect(probe.publicConcreteExport).toBe(false);
});
it('denies the registered integration checker for a foreign proof inside genuine current local authority', () => {
  expect(probe.currentLocalActor).toBe(true);
  expect(probe.foreignProofDenied).toBe(true);
});

it('serves the current safe HTTP projection from AppModule despite browser authority claims', () => {
  expect(probe.currentHttpProjection).toBe(true);
});
it('denies bearer fallback and the next HTTP request after committed membership revoke', () => {
  expect(probe.noBearerFallback).toBe(true);
  expect(probe.revokedHttpDenied).toBe(true);
});

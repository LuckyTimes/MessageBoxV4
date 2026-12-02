import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxCurrentAccessResponse } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';

const serverScript = `
import 'reflect-metadata';
import { once } from 'node:events';
import { Module, VersioningType } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { AccessModule } from './dist/modules/access/access.module.js';
import { ConfigModule } from './dist/platform/config/config.module.js';
import { AppConfig } from './dist/platform/config/app-config.js';
import { DomainExceptionFilter } from './dist/platform/http/errors.js';
const configuration = once(process, 'message');
process.send?.('configuration-ready');
const [runtimeUrl] = await configuration;
if (typeof runtimeUrl !== 'string') throw new Error('Missing synthetic configuration');
Module({ providers: [{ provide: AppConfig, useValue: new AppConfig({
  NODE_ENV: 'test', DATABASE_URL: runtimeUrl, PORT: 3000, CORS_ORIGINS: ''
}) }], exports: [AppConfig] })(ConfigModule);
const app = await NestFactory.create(AccessModule, { logger: false, abortOnError: false });
app.setGlobalPrefix('api');
app.enableVersioning({ type: VersioningType.URI });
app.useGlobalFilters(new DomainExceptionFilter(app.get(HttpAdapterHost)));
await app.listen(0, '127.0.0.1');
process.send?.(await app.getUrl());
await once(process, 'message');
await app.close();
process.disconnect();
`;
let fixture: AccessFixture;
let child: ChildProcess | undefined;
let origin = '';
async function boot(): Promise<string> {
  const processHandle = spawn('node', ['--input-type=module', '--eval', serverScript], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  child = processHandle;
  let diagnostic = '';
  processHandle.stderr?.on('data', (chunk: Buffer) => {
    diagnostic += chunk.toString();
  });
  return new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      processHandle.kill();
      reject(new Error('DI boot timed out'));
    }, 10000);
    processHandle.on('message', (message: unknown) => {
      if (message === 'configuration-ready') {
        processHandle.send(fixture.database.runtimeUrl);
        return;
      }
      clearTimeout(timer);
      if (typeof message !== 'string') reject(new Error('Invalid HTTP origin'));
      else resolve(message);
    });
    processHandle.once('exit', (code) => {
      clearTimeout(timer);
      if (code !== 0) reject(new Error('DI boot failed: ' + diagnostic));
    });
  });
}
beforeAll(async () => {
  fixture = await openAccessFixture();
  origin = await boot();
});
afterAll(async () => {
  if (child?.exitCode === null && child.connected) {
    const exited = once(child, 'exit');
    child.send('close');
    const timer = setTimeout(() => {
      child?.kill();
    }, 5000);
    await exited;
    clearTimeout(timer);
  }
  await fixture.close();
});
async function request(cookie?: string, authorization?: string) {
  const headers = new Headers();
  if (cookie !== undefined) headers.set('cookie', cookie);
  if (authorization !== undefined) headers.set('authorization', authorization);
  return fetch(origin + '/api/v1/access/current', { headers });
}
it('boots actual compiled AccessModule and returns only safe current own projection', async () => {
  const scenario = await fixture.seed();
  const response = await request('mb_session=' + scenario.cookie);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const body = MessageBoxCurrentAccessResponse.parse(await response.json());
  expect(body).toEqual({
    role: 'tenant_admin',
    hasOwnerGrant: true,
    groupIds: [],
    sendPolicy: { mode: 'selected', accountIds: [] },
    configVersion: 1,
    accessRevision: 1,
  });
});
it('returns authentication required without a local cookie', async () => {
  expect((await request()).status).toBe(401);
});
it('does not accept a bootstrap credential as local session authority', async () => {
  expect((await request('mb_session=b1.' + 'A'.repeat(43))).status).toBe(401);
});
it('rejects explicit authorization instead of falling back to a valid cookie', async () => {
  const scenario = await fixture.seed();
  expect((await request('mb_session=' + scenario.cookie, 'Bearer invalid')).status).toBe(403);
});
it('rejects duplicate local credentials', async () => {
  const scenario = await fixture.seed();
  expect(
    (await request('mb_session=' + scenario.cookie + '; mb_session=' + scenario.cookie)).status,
  ).toBe(403);
});
it('reflects current membership revoke on the next HTTP request', async () => {
  const scenario = await fixture.seed();
  expect((await request('mb_session=' + scenario.cookie)).status).toBe(200);
  await fixture.database.admin.query('UPDATE identity.memberships SET enabled=false WHERE id=$1', [
    scenario.membershipId,
  ]);
  expect((await request('mb_session=' + scenario.cookie)).status).toBe(401);
});
it('does not project another tenant groups through a local session', async () => {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  const foreign = await fixture.seed();
  await fixture.database.admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES(gen_random_uuid(),$1,'Foreign')",
    [foreign.tenantId],
  );
  const response = await request('mb_session=' + scenario.cookie);
  expect(response.status).toBe(200);
  expect(MessageBoxCurrentAccessResponse.parse(await response.json()).groupIds).toEqual([]);
});

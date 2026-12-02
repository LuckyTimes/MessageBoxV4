import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MessageBoxLocalSessionResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalLogoutResponse,
} from '@app/contracts';
import { openLocalAuthFixture, type LocalAuthFixture } from '../fixtures/local-auth.js';

const serverScript = `
import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { Module, VersioningType } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { IdentityModule } from './dist/modules/identity/identity.module.js';
import { ConfigModule } from './dist/platform/config/config.module.js';
import { AppConfig } from './dist/platform/config/app-config.js';
import { DomainExceptionFilter } from './dist/platform/http/errors.js';
const configuration = once(process, 'message');
process.send?.('configuration-ready');
const [runtimeUrl] = await configuration;
if (typeof runtimeUrl !== 'string') throw new Error('Missing synthetic configuration');
Module({ providers: [{ provide: AppConfig, useValue: new AppConfig({
  NODE_ENV: 'test', DATABASE_URL: runtimeUrl, PORT: 3000, CORS_ORIGINS: '', LOCAL_AUTH_PUBLIC_ORIGIN: 'http://localhost', LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url')
}) }], exports: [AppConfig] })(ConfigModule);
const app = await NestFactory.create(IdentityModule, { logger: false, abortOnError: false });
app.setGlobalPrefix('api');
app.enableVersioning({ type: VersioningType.URI });
app.useGlobalFilters(new DomainExceptionFilter(app.get(HttpAdapterHost)));
await app.listen(0, '127.0.0.1');
process.send?.(await app.getUrl());
await once(process, 'message');
await app.close();
process.disconnect();
`;
let fixture: LocalAuthFixture;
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
  fixture = await openLocalAuthFixture();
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

interface LoginSession {
  readonly cookie: string;
  readonly csrfToken: string;
}
function cookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique response cookie');
  return value;
}
async function bootstrap(): Promise<LoginSession> {
  const response = await fetch(origin + '/api/v1/auth/bootstrap');
  expect(response.status).toBe(200);
  const body = MessageBoxLocalBootstrapResponse.parse(await response.json());
  return { cookie: cookie(response, 'mb_auth_bootstrap'), csrfToken: body.csrfToken };
}
function post(path: string, body: unknown, headers: Readonly<Record<string, string>>) {
  return fetch(origin + '/api/v1/auth/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
    body: JSON.stringify(body),
  });
}
async function login() {
  const scenario = await fixture.seed();
  const anonymous = await bootstrap();
  const response = await post(
    'login',
    {
      tenantId: scenario.tenantId,
      email: scenario.actorId + '@example.invalid',
      password: 'synthetic-local-auth-password',
    },
    { cookie: anonymous.cookie, 'x-csrf-token': anonymous.csrfToken },
  );
  expect(response.status).toBe(200);
  const session = MessageBoxLocalSessionResponse.parse(await response.json());
  if (session.state !== 'authenticated') throw new Error('Expected authenticated result');
  return { scenario, session, cookie: cookie(response, 'mb_session') };
}
it('boots actual IdentityModule and restores bootstrap without rotating or extending it', async () => {
  const anonymous = await bootstrap();
  const response = await fetch(origin + '/api/v1/auth/bootstrap', {
    headers: { cookie: anonymous.cookie },
  });
  expect(response.status).toBe(200);
  expect(cookie(response, 'mb_auth_bootstrap')).toBe(anonymous.cookie);
  expect(MessageBoxLocalBootstrapResponse.parse(await response.json()).csrfToken).toBe(
    anonymous.csrfToken,
  );
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('set-cookie')).toContain('Path=/api/v1/auth; HttpOnly; SameSite=Lax');
});
it('logs in with real password and returns only a committed current session', async () => {
  const result = await login();
  const response = await fetch(origin + '/api/v1/auth/session', {
    headers: { cookie: result.cookie },
  });
  expect(response.status).toBe(200);
  expect(MessageBoxLocalSessionResponse.parse(await response.json())).toEqual(result.session);
  expect(result.cookie).toMatch(/^mb_session=v1\./);
  expect(response.headers.get('set-cookie')).toBeNull();
});
it('revokes on logout and denies subsequent restore while confirming repeated logout', async () => {
  const result = await login();
  const headers = { cookie: result.cookie, 'x-csrf-token': result.session.csrfToken };
  const response = await post('logout', {}, headers);
  expect(response.status).toBe(200);
  expect(MessageBoxLocalLogoutResponse.parse(await response.json()).revocation).toBe('confirmed');
  expect(cookie(response, 'mb_session')).toBe('mb_session=');
  expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
  expect(
    (await fetch(origin + '/api/v1/auth/session', { headers: { cookie: result.cookie } })).status,
  ).toBe(401);
  expect((await post('logout', {}, headers)).status).toBe(200);
});
it('rejects wrong password for another selected tenant without leaking prior tenant data', async () => {
  const first = await login();
  const second = await fixture.seed();
  const anonymous = await bootstrap();
  const response = await post(
    'login',
    {
      tenantId: second.tenantId,
      email: second.actorId + '@example.invalid',
      password: 'incorrect',
    },
    { cookie: first.cookie + '; ' + anonymous.cookie, 'x-csrf-token': anonymous.csrfToken },
  );
  expect(response.status).toBe(401);
  expect(response.headers.get('set-cookie')).toBeNull();
  const body: unknown = await response.json();
  expect(JSON.stringify(body)).not.toContain(first.scenario.tenantId);
});
it('rejects absent bootstrap CSRF without issuing a session cookie', async () => {
  const scenario = await fixture.seed();
  const anonymous = await bootstrap();
  const response = await post(
    'login',
    {
      tenantId: scenario.tenantId,
      email: scenario.actorId + '@example.invalid',
      password: 'synthetic-local-auth-password',
    },
    { cookie: anonymous.cookie },
  );
  expect(response.status).toBe(401);
  expect(response.headers.get('set-cookie')).toBeNull();
});
it('rejects foreign and null origins before allocating bootstrap', async () => {
  expect(
    (
      await fetch(origin + '/api/v1/auth/bootstrap', {
        headers: { origin: 'https://foreign.invalid' },
      })
    ).status,
  ).toBe(403);
  expect(
    (await fetch(origin + '/api/v1/auth/bootstrap', { headers: { origin: 'null' } })).status,
  ).toBe(403);
});
it('rejects Authorization rather than falling back to a valid session', async () => {
  const result = await login();
  const response = await fetch(origin + '/api/v1/auth/session', {
    headers: { cookie: result.cookie, authorization: 'Bearer invalid' },
  });
  expect(response.status).toBe(403);
});
it('rejects malformed body without reflecting the password in errors', async () => {
  const response = await post('login', { password: 'PRIVATE_PASSWORD', extra: true }, {});
  expect(response.status).toBe(400);
  expect(await response.text()).not.toContain('PRIVATE_PASSWORD');
});

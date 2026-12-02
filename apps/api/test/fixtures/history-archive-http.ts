import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import type { AccessScenario } from './access.js';
import { policyOrigin } from './user-group-policy-http.js';
import { closePolicyHttpChild, type PolicyChildExit } from './user-policy-http-close.js';
import { eventSchema, type PolicyEvent, type PolicyLogin } from './user-policy-http-events.js';
import { successfulJson, uniqueCookie } from './user-policy-http-response.js';

const server = `
import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './dist/app.module.js';
import { AppConfig } from './dist/platform/config/app-config.js';
import { DomainExceptionFilter } from './dist/platform/http/errors.js';
import { registerContactBodyParsers } from './dist/modules/messaging/index.js';
const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
const config = app.get(AppConfig);
const database = new URL(config.databaseUrl);
if (config.nodeEnv !== 'test' || database.host !== '127.0.0.1:15433' ||
    database.pathname !== '/mb4_synthetic_verify' || database.username !== 'mb4_runtime')
  throw new Error('Invalid archive history child target');
app.useGlobalFilters(app.get(DomainExceptionFilter));
app.setGlobalPrefix('api');
app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
app.enableCors({ origin: [...config.corsOrigins] });
registerContactBodyParsers(app);
let shuttingDown = false;
async function close() {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await app.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}
process.once('SIGTERM', close);
process.once('disconnect', close);
await app.listen(0, '127.0.0.1');
process.send({ type: 'ready', url: await app.getUrl(), pid: process.pid });
`;

async function ready(child: ChildProcess): Promise<PolicyEvent> {
  const timeout = AbortSignal.timeout(15000);
  const remaining = new AbortController();
  const signal = AbortSignal.any([timeout, remaining.signal]);
  try {
    const result = await Promise.race([
      once(child, 'message', { signal }),
      once(child, 'exit', { signal }).then(() => {
        throw new Error('Archive history child exited before ready');
      }),
    ]);
    const values: readonly unknown[] = result;
    return eventSchema.parse(values[0]);
  } finally {
    remaining.abort();
  }
}

export class HistoryArchiveHttp {
  readonly events: PolicyEvent[] = [];
  readonly bootstrapHashes = new Set<string>();
  exit: PolicyChildExit | null = null;
  private child: ChildProcess | undefined;
  private base = '';

  async start(runtimeUrl: string, key: string): Promise<void> {
    const child = spawn(process.execPath, ['--input-type=module', '--eval', server], {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        DATABASE_URL: runtimeUrl,
        LOCAL_AUTH_PUBLIC_ORIGIN: policyOrigin,
        LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
        HISTORY_CURSOR_KEY: key,
      },
    });
    this.child = child;
    const event = await ready(child);
    const url = new URL(event.url ?? '');
    if (
      event.type !== 'ready' ||
      event.pid !== child.pid ||
      url.protocol !== 'http:' ||
      url.hostname !== '127.0.0.1'
    )
      throw new Error('Archive history HTTP child identity mismatch');
    this.base = url.origin;
    this.events.push(event);
  }

  sessionEndpoint(id: string): string {
    return this.base + '/api/v1/subjects/' + id + '/session';
  }

  headers(s: PolicyLogin): Record<string, string> {
    return {
      'content-type': 'application/json',
      origin: policyOrigin,
      cookie: s.cookie,
      'x-csrf-token': s.csrf,
    };
  }

  async login(s: AccessScenario): Promise<PolicyLogin> {
    const bootstrap = await fetch(this.base + '/api/v1/auth/bootstrap', {
      signal: AbortSignal.timeout(15000),
    });
    const anonymous = MessageBoxLocalBootstrapResponse.parse(
      await successfulJson(bootstrap, 'HISTORY_BOOTSTRAP'),
    );
    const cookie = uniqueCookie(bootstrap, 'mb_auth_bootstrap');
    this.bootstrapHashes.add(
      createHash('sha256').update(cookie.slice('mb_auth_bootstrap='.length), 'ascii').digest('hex'),
    );
    const response = await fetch(this.base + '/api/v1/auth/login', {
      method: 'POST',
      headers: this.headers({ ...s, cookie, csrf: anonymous.csrfToken }),
      body: JSON.stringify({
        tenantId: s.tenantId,
        email: s.actorId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
      signal: AbortSignal.timeout(15000),
    });
    const session = MessageBoxLocalSessionResponse.parse(
      await successfulJson(response, 'HISTORY_LOGIN'),
    );
    if (
      session.state !== 'authenticated' ||
      session.principal.tenantId !== s.tenantId ||
      session.principal.userId !== s.actorId
    )
      throw new Error('Archive history authenticated identity mismatch');
    return {
      ...s,
      cookie: uniqueCookie(response, 'mb_session'),
      csrf: session.csrfToken,
      sessionId: session.principal.sessionId,
      membershipId: session.principal.membershipId,
    };
  }

  async close(): Promise<void> {
    this.exit = await closePolicyHttpChild(this.child);
  }
}

import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';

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

let child: ChildProcess | undefined;
let database: DatabaseFixture;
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
        processHandle.send(database.runtimeUrl);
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

export interface PlatformHttpFixture {
  readonly origin: string;
  readonly database: DatabaseFixture;
  seed(): Promise<Readonly<{ id: string; email: string; password: string }>>;
  close(): Promise<void>;
}
export async function openPlatformHttpFixture(): Promise<PlatformHttpFixture> {
  database = await openDatabaseFixture('generated');
  const password = 'synthetic-platform-password';
  const encoded = await new PasswordCodecAdapter().hash(password);
  const principals: string[] = [];
  const origin = await boot();
  return {
    origin,
    database,
    async seed() {
      const id = randomUUID();
      principals.push(id);
      const email = id + '@example.invalid';
      await database.admin.query(
        'INSERT INTO identity.platform_principals(id,email,name,enabled,credential_revision,auth_revision) VALUES($1,$2,$3,true,1,1)',
        [id, email, 'Synthetic platform operator'],
      );
      await database.admin.query(
        'INSERT INTO identity.platform_credentials(principal_id,encoded_hash) VALUES($1,$2)',
        [id, encoded],
      );
      await database.admin.query(
        "INSERT INTO identity.platform_grants(principal_id,role,enabled,grant_revision) VALUES($1,'platform_admin',true,1)",
        [id],
      );
      return { id, email, password };
    },
    async close() {
      await closeServer();
      await database.admin.query(
        'DELETE FROM identity.platform_auth_sessions WHERE principal_id=ANY($1::uuid[])',
        [principals],
      );
      await database.admin.query(
        'DELETE FROM identity.platform_grants WHERE principal_id=ANY($1::uuid[])',
        [principals],
      );
      await database.admin.query(
        'DELETE FROM identity.platform_credentials WHERE principal_id=ANY($1::uuid[])',
        [principals],
      );
      await database.admin.query(
        'DELETE FROM identity.platform_principals WHERE id=ANY($1::uuid[])',
        [principals],
      );
      await database.close();
    },
  };
}

async function closeServer(): Promise<void> {
  if (child?.exitCode === null && child.connected) {
    const exited = once(child, 'exit');
    child.send('close');
    const timer = setTimeout(() => {
      child?.kill();
    }, 5000);
    await exited;
    clearTimeout(timer);
  }
}

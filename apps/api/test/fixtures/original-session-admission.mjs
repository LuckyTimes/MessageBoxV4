import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { sql } from 'drizzle-orm';
import {
  IdentityModule,
  LocalOriginalSessionFacade,
  LocalMutationSessionFacade,
  LocalAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { LocalBrowserAuthentication } from '../../dist/modules/identity/application/local-auth.facade.js';
import { LocalSessionReader } from '../../dist/modules/identity/application/local-auth.js';
import { ConfigModule } from '../../dist/platform/config/config.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';

const configuration = once(process, 'message');
process.send('configuration-ready');
const [runtimeUrl] = await configuration;
if (typeof runtimeUrl !== 'string') throw new Error('Missing synthetic database');
Module({
  providers: [
    {
      provide: AppConfig,
      useValue: new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: runtimeUrl,
        PORT: 3000,
        CORS_ORIGINS: '',
        LOCAL_AUTH_PUBLIC_ORIGIN: 'https://terminal.example.invalid',
        LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
      }),
    },
  ],
  exports: [AppConfig],
})(ConfigModule);
const app = await NestFactory.createApplicationContext(IdentityModule, {
  logger: false,
  abortOnError: false,
});
const origin = app.get(LocalOriginalSessionFacade);
const mutations = app.get(LocalMutationSessionFacade);
const cookies = app.get(LocalAuthenticationFacade);
const browser = app.get(LocalBrowserAuthentication);
const runner = app.get(TransactionRunner);
const database = app.get(DATABASE);
const reader = app.get(LocalSessionReader);
const releases = new Map();
let closedScope;
process.send('ready');

function plan(s, mode = 'shared') {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId: s.tenantId, resourceId: s.tenantId, mode },
  ];
}
function request(proof, s, options = {}) {
  return {
    admission: proof,
    operationId: randomUUID(),
    locks: options.noLocks ? [] : plan(s, options.mode),
  };
}
async function pause(id, scope, s) {
  const rows = await database
    .resolve(scope, { tenantId: s.tenantId, actorId: s.actorId })
    .execute(sql`SELECT pg_backend_pid() AS pid`);
  const ready = new Promise((resolve) => releases.set(id, resolve));
  process.send({ id, event: 'entered', pid: rows.rows[0].pid });
  await ready;
}
async function capture(s) {
  const intent = await mutations.prepare({
    cookie: 'mb_session=' + s.cookie,
    authorization: undefined,
    origin: 'https://terminal.example.invalid',
    csrfToken: s.csrfToken,
  });
  try {
    return await runner.run(request(mutations.proof(intent), s), (scope) =>
      origin.capture(scope, mutations.proof(intent)),
    );
  } finally {
    mutations.finish(intent);
  }
}
async function execute(message) {
  const { id, op, s } = message;
  if (op === 'capture') return capture(s);
  if (op === 'logout')
    return browser.passwordLogout({
      credential: s.cookie,
      csrfToken: s.csrfToken,
    });
  if (op === 'hold-logout') {
    const revoke = reader.revokePredecessor.bind(reader);
    reader.revokePredecessor = async (...args) => {
      await revoke(...args);
      await pause(id, args[0], s);
    };
    try {
      return await browser.passwordLogout({ credential: s.cookie, csrfToken: s.csrfToken });
    } finally {
      reader.revokePredecessor = revoke;
    }
  }
  const proof =
    message.kind === 'cookie'
      ? await cookies.verifyCookie(s.cookie)
      : message.kind === 'plain'
        ? message.reference
        : message.kind === 'clone'
          ? { ...origin.recover(message.reference) }
          : origin.recover(message.reference);
  if (op === 'cookie-resolve') return cookies.resolve(proof);
  if (op === 'closed-scope') return origin.revalidate(closedScope, proof);
  const work = async (scope) => {
    closedScope = scope;
    process.send({ id, event: 'work' });
    if (message.cloneScope) await origin.revalidate({ ...scope }, proof);
    if (message.targetId) {
      await database
        .resolve(scope, { tenantId: s.tenantId, actorId: s.actorId })
        .execute(
          sql`UPDATE identity.users SET name='020 staged' WHERE id=${message.targetId}::uuid`,
        );
      const staged = await database
        .resolve(scope, { tenantId: s.tenantId, actorId: s.actorId })
        .execute(sql`SELECT name FROM identity.users WHERE id=${message.targetId}::uuid`);
      if (staged.rows[0]?.name !== '020 staged') throw new Error('Missing staged update');
    }
    if (message.pause) await pause(id, scope, s);
    return scope.tenantId;
  };
  const input = request(proof, s, message);
  if (message.sessionLocks)
    return runner.withSessionLocks(input, (handle) =>
      runner.runWithSessionLocks(handle, input, work),
    );
  return runner.run(input, work);
}
process.on('message', (message) => {
  if (message === 'close') {
    void app.close().then(() => process.disconnect());
    return;
  }
  if (message.op === 'release') {
    const release = releases.get(message.id);
    releases.delete(message.id);
    release?.();
    return;
  }
  void execute(message).then(
    (value) => process.send({ id: message.id, done: true, ok: true, value }),
    (error) =>
      process.send({ id: message.id, done: true, ok: false, code: error.code ?? error.name }),
  );
});

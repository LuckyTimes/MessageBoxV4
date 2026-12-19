import 'reflect-metadata';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

let app;
let release;
let heldTenant;
let watched;
function send(message) {
  if (process.connected) process.send(message);
}
async function guard() {
  const target = new URL(process.env.DATABASE_URL);
  const batch = process.env.MB4_GENERATED_BATCH;
  if (
    target.hostname !== '127.0.0.1' ||
    target.port !== '15433' ||
    target.pathname !== '/mb4_synthetic_verify' ||
    target.username !== 'mb4_runtime' ||
    (batch !== '045_001' && batch !== '052_003')
  )
    throw new Error('Synthetic child target rejected');
  const receipt = await readFile('.cache/messagebox-v4/MB4-020/generated-batch-' + batch + '.json');
  if (createHash('sha256').update(receipt).digest('hex') !== process.env.MB4_GENERATED_RECEIPT)
    throw new Error('Synthetic receipt mismatch');
  const pinPath = process.env.MB4_SOURCE_PINS;
  if (!pinPath?.startsWith('.cache/messagebox-v4/MB4-032/tenant-audit-pins-'))
    throw new Error('Missing own fixture pins');
  const pins = JSON.parse(await readFile(pinPath, 'utf8'));
  for (const [path, expected] of Object.entries(pins)) {
    const actual = createHash('sha256')
      .update(await readFile(path))
      .digest('hex');
    if (actual !== expected) throw new Error('Child input pin mismatch');
  }
}
function observeExclusive(PostgresAdvisoryLocks) {
  const acquire = PostgresAdvisoryLocks.prototype.acquire;
  PostgresAdvisoryLocks.prototype.acquire = async function (client, plan, options) {
    if (
      !watched ||
      !plan.some(
        (key) => key.exclusive && key.first === watched.first && key.second === watched.second,
      )
    )
      return acquire.call(this, client, plan, options);
    const selected = watched;
    const query = client.query;
    client.query = async function (...args) {
      const result = await query.apply(this, args);
      if (
        watched === selected &&
        args[0] === 'SELECT pg_try_advisory_xact_lock($1,$2) AS acquired' &&
        args[1]?.[0] === selected.first &&
        args[1]?.[1] === selected.second &&
        result.rows[0]?.acquired === false
      ) {
        watched = undefined;
        send({ kind: 'blocked' });
      }
      return result;
    };
    try {
      return await acquire.call(this, client, plan, options);
    } finally {
      client.query = query;
    }
  };
}
function holdRead(audit) {
  const list = audit.list.bind(audit);
  audit.list = async (scope, query) => {
    const page = await list(scope, query);
    if (scope.tenantId === heldTenant) {
      heldTenant = undefined;
      const barrier = Promise.withResolvers();
      release = barrier.resolve;
      send({ kind: 'read-held' });
      await barrier.promise;
    }
    return page;
  };
}
async function close() {
  release?.();
  await app?.close();
  if (process.connected) process.disconnect();
}
function control(normalizeLocks) {
  process.on('message', (message) => {
    if (message?.kind === 'release') release?.();
    if (message?.kind === 'close') void close();
    if (message?.kind !== 'arm') return;
    if (typeof message.tenantId !== 'string' || !/^[a-f0-9-]{36}$/.test(message.tenantId))
      throw new Error('Invalid barrier tenant');
    heldTenant = message.tenantId;
    watched = normalizeLocks(
      [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: heldTenant,
          resourceId: heldTenant,
          mode: 'exclusive',
        },
      ],
      heldTenant,
    )[0];
    send({ kind: 'armed' });
  });
}
async function start() {
  await guard();
  const { AppModule } = await import('../../dist/app.module.js');
  const { AuditReadFacade } = await import('../../dist/modules/audit/index.js');
  const { DomainExceptionFilter } = await import('../../dist/platform/http/errors.js');
  const { StructuredLogger } = await import('../../dist/platform/logging/logger.js');
  const { PostgresAdvisoryLocks, normalizeLocks } =
    await import('../../dist/platform/database/advisory-lock.adapter.js');
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  const logger = app.get(StructuredLogger);
  app.use((request, response, next) => {
    const correlation = filter.assignCorrelation(request);
    logger.observeHttp(response, correlation, () => filter.errorCode(request));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  observeExclusive(PostgresAdvisoryLocks);
  holdRead(app.get(AuditReadFacade, { strict: false }));
  control(normalizeLocks);
  await app.listen(Number(process.env.PORT), '127.0.0.1');
  send({ kind: 'ready', pid: process.pid });
}
start().catch(async () => {
  send({ kind: 'error' });
  process.exitCode = 1;
  await close();
});

import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { sql } from 'drizzle-orm';
import { AppModule } from '../../dist/app.module.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import {
  PostgresAdvisoryLocks,
  normalizeLocks,
} from '../../dist/platform/database/advisory-lock.adapter.js';
import { WorkspaceLifecycleRepository } from '../../dist/modules/workspaces/application/workspace-lifecycle.repository.js';
import { AuditRepository } from '../../dist/modules/audit/application/record-event.js';

const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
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
const database = app.get(DATABASE, { strict: false });
const repository = app.get(WorkspaceLifecycleRepository, { strict: false });
const audit = app.get(AuditRepository, { strict: false });
const originalSave = repository.save;
const originalAppend = audit.append;
const originalAcquire = PostgresAdvisoryLocks.prototype.acquire;
let target;
let mode;
let watched;
repository.save = async function (scope, binding, input) {
  const result = await originalSave.call(this, scope, binding, input);
  if (binding.tenantId === target && mode === 'save') {
    mode = undefined;
    await database.resolve(scope, binding).execute(sql`SELECT 1/0`);
  }
  return result;
};
audit.append = async function (scope, binding, event) {
  const result = await originalAppend.call(this, scope, binding, event);
  if (binding.tenantId !== target || event.action !== 'workspace.suspend') return result;
  const selected = mode;
  mode = undefined;
  if (selected === 'audit-recoverable')
    await database.resolve(scope, binding).execute(sql`SELECT 1/0`);
  if (selected === 'audit-fatal') throw new Error('Synthetic lifecycle unknown failure');
  return result;
};
PostgresAdvisoryLocks.prototype.acquire = async function (client, plan, options) {
  if (
    !watched ||
    !plan.some(
      (key) => key.exclusive && key.first === watched.first && key.second === watched.second,
    )
  )
    return originalAcquire.call(this, client, plan, options);
  const query = client.query;
  const selected = watched;
  client.query = async function (...args) {
    const result = await query.apply(this, args);
    if (
      args[0] === 'SELECT pg_try_advisory_xact_lock($1,$2) AS acquired' &&
      args[1]?.[0] === selected.first &&
      args[1]?.[1] === selected.second &&
      result.rows[0]?.acquired === false &&
      watched === selected
    ) {
      watched = undefined;
      process.send?.({ type: 'blocked' });
    }
    return result;
  };
  try {
    return await originalAcquire.call(this, client, plan, options);
  } finally {
    client.query = query;
  }
};
process.on('message', (message) => {
  if (
    !message ||
    typeof message !== 'object' ||
    typeof message.target !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(message.target) ||
    !['save', 'audit-recoverable', 'audit-fatal', 'barrier'].includes(message.mode)
  ) {
    process.exitCode = 1;
    return;
  }
  target = message.target;
  mode = message.mode;
  watched =
    mode === 'barrier'
      ? normalizeLocks(
          [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId: target,
              resourceId: target,
              mode: 'exclusive',
            },
          ],
          target,
        )[0]
      : undefined;
  process.send?.({ type: 'armed' });
});
async function close() {
  repository.save = originalSave;
  audit.append = originalAppend;
  PostgresAdvisoryLocks.prototype.acquire = originalAcquire;
  await app.close();
  process.disconnect?.();
}
process.once('SIGTERM', () => {
  void close();
});
await app.listen(0, '127.0.0.1');
process.send?.({ type: 'ready', url: await app.getUrl() });

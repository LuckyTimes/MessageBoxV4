import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { AppModule } from '../../dist/app.module.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { StructuredLogger } from '../../dist/platform/logging/logger.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { PostgresAdvisoryLocks } from '../../dist/platform/database/advisory-lock.adapter.js';
import { platformPrincipalLock } from '../../dist/platform/database/platform-control.adapter.js';
import { ProvisioningCompletionPort } from '../../dist/platform/database/platform-provisioning.js';
import {
  InitialOwnerFacade,
  PlatformAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { ProvisionWorkspaceWorkflow } from '../../dist/modules/administration/application/provision-workspace.use-case.js';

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
const completion = app.get(ProvisioningCompletionPort, { strict: false });
const owner = app.get(InitialOwnerFacade, { strict: false });
const authentication = app.get(PlatformAuthenticationFacade, { strict: false });
const workflow = app.get(ProvisionWorkspaceWorkflow, { strict: false });
const originalCreate = owner.create;
const originalIntent = workflow.createIntent;
const originalAcquire = PostgresAdvisoryLocks.prototype.acquire;
let armed;
let releaseGate;

owner.create = async function (scope, prepared) {
  const result = await originalCreate.call(this, scope, prepared);
  const binding = completion.requireProvisioning(scope);
  if (armed?.mode === 'owner-failure' && armed.target === binding.principalId) {
    armed = undefined;
    process.send?.({ type: 'owner-created', tenantId: binding.tenantId, ownerId: binding.ownerId });
    await database
      .resolve(scope, { tenantId: binding.tenantId, actorId: binding.principalId })
      .execute(sql`SELECT 1/0`);
  }
  return result;
};
workflow.createIntent = async function (...args) {
  const result = await originalIntent.apply(this, args);
  const identity = authentication.resolve(args[0]);
  if (armed?.mode === 'barrier' && armed.target === identity.principalId) {
    const gate = new Promise((resolve) => {
      releaseGate = resolve;
    });
    const timer = setTimeout(() => releaseGate?.(), 5000);
    process.send?.({ type: 'prepared' });
    try {
      await gate;
    } finally {
      clearTimeout(timer);
      releaseGate = undefined;
    }
  }
  return result;
};
PostgresAdvisoryLocks.prototype.acquire = async function (client, plan, options) {
  const selected = armed?.mode === 'barrier' ? platformPrincipalLock(armed.target)[0] : undefined;
  if (
    !selected ||
    !plan.some(
      (key) => !key.exclusive && key.first === selected.first && key.second === selected.second,
    )
  )
    return originalAcquire.call(this, client, plan, options);
  const query = client.query;
  client.query = async function (...args) {
    const result = await query.apply(this, args);
    if (
      args[0] === 'SELECT pg_try_advisory_xact_lock_shared($1,$2) AS acquired' &&
      args[1]?.[0] === selected.first &&
      args[1]?.[1] === selected.second &&
      result.rows[0]?.acquired === false &&
      armed?.mode === 'barrier'
    ) {
      armed = undefined;
      process.send?.({ type: 'blocked', acquired: false });
    }
    return result;
  };
  try {
    return await originalAcquire.call(this, client, plan, options);
  } finally {
    client.query = query;
  }
};
const command = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('arm'),
    target: z.uuid(),
    mode: z.enum(['owner-failure', 'barrier']),
  }),
  z.strictObject({ type: z.literal('release') }),
]);
process.on('message', (input) => {
  const parsed = command.safeParse(input);
  if (!parsed.success) {
    process.exitCode = 1;
    return;
  }
  if (parsed.data.type === 'arm') {
    armed = parsed.data;
    process.send?.({ type: 'armed' });
  } else {
    releaseGate?.();
    process.send?.({ type: 'released' });
  }
});
async function close() {
  releaseGate?.();
  owner.create = originalCreate;
  workflow.createIntent = originalIntent;
  PostgresAdvisoryLocks.prototype.acquire = originalAcquire;
  await app.close();
  process.disconnect?.();
}
process.once('SIGTERM', () => {
  void close();
});
await app.listen(0, '127.0.0.1');
process.send?.({ type: 'ready', url: await app.getUrl(), pid: process.pid });

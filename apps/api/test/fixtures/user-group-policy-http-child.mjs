import { bindingScopeCommand, runBindingScope } from './binding-scope-child.mjs';
import { installBindingFaultHooks } from './binding-fault-hooks.mjs';
import { installBindingSessionBridge } from './binding-session-hook-bridge.mjs';
import { transferControlCommand, runTransferControl } from './transfer-command-child.mjs';
import { installTransferSessionBridge } from './transfer-session-hook-bridge.mjs';
import { TransferGetHooks } from './transfer-get-hooks.mjs';
import { channelConsentCommand, runChannelConsent } from './transfer-consent-child.mjs';
import { sessionImmutableCommand, runSessionImmutable } from './session-immutable-child.mjs';
import { SessionHttpHooks } from './session-http-hooks.mjs';
import { attachmentCommand, runAttachment } from './dialog-attachment-owner-child.mjs';
import { eligibilityCommand, runEligibility } from './send-eligibility-child.mjs';
import { registerContactBodyParsers } from '../../dist/modules/messaging/index.js';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { AppModule } from '../../dist/app.module.js';
import { ConfigModule } from '../../dist/platform/config/config.module.js';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { UserGroupPolicyHttpUseCase } from '../../dist/modules/administration/application/manage-user-group-policy.use-case.js';
import { UserPolicyHttpHooks } from './user-group-policy-http-hooks.mjs';
let app;
let hooks;
let sessionHooks;
let transferGetHooks;
let closing = false;
const emit = (value) => process.send?.(value);
const commands = z.discriminatedUnion('type', [
  bindingScopeCommand,
  transferControlCommand,
  channelConsentCommand,
  sessionImmutableCommand,
  eligibilityCommand,
  attachmentCommand,
  z.strictObject({
    type: z.literal('arm'),
    tenantId: z.uuid(),
    actorId: z.uuid(),
    sessionId: z.uuid(),
    targetId: z.uuid(),
    mode: z.enum([
      'session-binding-replan',
      'session-binding-contact',
      'session-binding-messages',
      'session-binding-media',
      'session-binding-ledger',
      'session-binding-intent',
      'session-binding-audit',
      'transfer-get-add',
      'transfer-get-remove',
      'transfer-get-churn',
      'session-close-sql',
      'session-revoke-pause',
      'session-pending-sql',
      'session-ledger-sql',
      'session-command-pause',
      'session-read-pause',
      'session-final-csrf',
      'session-lost-response',
      'session-call-guard',
      'session-unknown-commit',
      'groups',
      'finalize',
      'identity',
      'audit-fatal',
      'audit-savepoint',
      'final-csrf',
      'race',
      'delete-final-csrf',
      'delete-sql',
      'delete-references',
      'delete-new-reference',
      'account-observe',
      'account-groups',
      'account-race',
      'account-discovery',
      'account-final-csrf',
    ]),
  }),
  z.strictObject({ type: z.literal('release') }),
  z.strictObject({
    type: z.literal('immutable'),
    cookie: z.string(),
    csrf: z.string(),
    userId: z.uuid(),
    expectedIdentityConfigVersion: z.string().regex(/^[1-9][0-9]*$/),
    expectedAccessConfigVersion: z.number().int().positive(),
    groupIds: z.array(z.uuid()),
  }),
  z.strictObject({
    type: z.literal('probe'),
    cookie: z.string(),
    mode: z.enum(['shared', 'exclusive', 'closed']),
    ids: z.array(z.uuid()),
  }),
]);
async function guard() {
  const context = await NestFactory.createApplicationContext(ConfigModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const config = context.get(AppConfig);
    const { manifest } = await admittedPolicyReceipt();
    const url = new URL(config.databaseUrl);
    if (
      config.nodeEnv !== 'test' ||
      url.hostname !== '127.0.0.1' ||
      url.port !== '15433' ||
      url.pathname !== '/' + manifest.database ||
      decodeURIComponent(url.username) !== 'mb4_runtime' ||
      url.href !== new URL(manifest.runtimeUrl).href
    )
      throw new Error('Unadmitted policy child target');
  } finally {
    await context.close();
  }
}
async function probe(command) {
  const cookies = app.get(LocalCookieAuthenticationFacade);
  const auth = app.get(LocalAuthenticationFacade);
  const proof = await cookies.verify({ cookie: command.cookie, authorization: undefined });
  const binding = auth.resolve(proof);
  let scope;
  try {
    const result = await app.get(TransactionRunner).run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: command.mode === 'shared' ? 'shared' : 'exclusive',
          },
        ],
      },
      async (current) => {
        scope = current;
        return app.get(ConnectionFacade).findPolicyAccounts(current, { accountIds: command.ids });
      },
    );
    if (command.mode === 'closed')
      await app.get(ConnectionFacade).findPolicyAccounts(scope, { accountIds: command.ids });
    emit({
      type: 'probe',
      status: result.status,
      count: result.status === 'found' ? result.accounts.length : 0,
    });
  } catch {
    emit({ type: 'probe', status: 'rejected' });
  }
}
async function immutable(input) {
  const headers = {
    cookie: input.cookie,
    authorization: undefined,
    csrfToken: input.csrf,
    origin: 'https://user-policy.example.invalid',
  };
  const command = {
    kind: 'groups',
    userId: input.userId,
    groupIds: [...input.groupIds],
    expectedIdentityConfigVersion: input.expectedIdentityConfigVersion,
    expectedAccessConfigVersion: input.expectedAccessConfigVersion,
  };
  const pending = app.get(UserGroupPolicyHttpUseCase).execute(headers, command, randomUUID());
  command.groupIds.splice(0, command.groupIds.length, randomUUID());
  headers.cookie = '';
  headers.csrfToken = '';
  const result = await pending;
  emit({ type: 'immutable', status: 'found', groupIds: result.groupIds });
}
async function close() {
  if (closing) return;
  closing = true;
  hooks?.release();
  sessionHooks?.release();
  try {
    await app?.close();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}
async function start() {
  await guard();
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  app.use((request, response, next) => {
    filter.assignCorrelation(request);
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  registerContactBodyParsers(app);
  hooks = new UserPolicyHttpHooks(app, emit);
  hooks.install();
  sessionHooks = new SessionHttpHooks(app, emit);
  sessionHooks.install();
  installTransferSessionBridge(app, sessionHooks);
  installBindingSessionBridge(app, sessionHooks);
  installBindingFaultHooks(app, sessionHooks);
  transferGetHooks = new TransferGetHooks(app, sessionHooks);
  transferGetHooks.install();
  await app.listen(0, '127.0.0.1');
  emit({ type: 'ready', pid: process.pid, url: await app.getUrl() });
}
function runOwningCommand(command) {
  if (command.type === 'binding-scope') {
    void runBindingScope(app, command, emit);
  } else if (command.type === 'transfer-control') {
    void runTransferControl(app, command, emit).catch(() =>
      emit({ type: 'fatal', stage: 'transfer-control' }),
    );
  } else if (command.type === 'session-immutable') {
    void runSessionImmutable(app, command, emit).catch(() =>
      emit({ type: 'fatal', stage: 'session-immutable' }),
    );
  } else if (command.type === 'channel-consent') {
    void runChannelConsent(app, command, emit);
  } else if (command.type === 'eligibility') {
    void runEligibility(app, hooks, command, emit);
  } else return false;
  return true;
}
process.on('message', (input) => {
  const parsed = commands.safeParse(input);
  if (!parsed.success || !app || closing) {
    emit({ type: 'fatal', stage: 'control' });
    return;
  }
  if (parsed.data.type === 'arm') {
    hooks.setArm(parsed.data);
    sessionHooks.setArm(parsed.data);
    transferGetHooks.setArm(parsed.data);
    emit({ type: 'armed' });
  } else if (parsed.data.type === 'release') {
    hooks.release();
    sessionHooks.release();
    emit({ type: 'released' });
  } else if (runOwningCommand(parsed.data)) {
    return;
  } else if (parsed.data.type === 'attachment') {
    void runAttachment(app, parsed.data, emit);
  } else if (parsed.data.type === 'probe') {
    void probe(parsed.data).catch(() => emit({ type: 'fatal', stage: 'probe' }));
  } else {
    void immutable(parsed.data).catch(() => emit({ type: 'fatal', stage: 'immutable' }));
  }
});
process.once('SIGTERM', () => {
  void close();
});
process.once('disconnect', () => {
  void close();
});
start().catch(async () => {
  emit({ type: 'fatal', stage: 'startup' });
  await app?.close();
  process.exit(1);
});

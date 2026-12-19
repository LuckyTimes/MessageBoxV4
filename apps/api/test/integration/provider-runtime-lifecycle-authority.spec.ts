import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { mkdtemp, open, rename, rm, writeFile, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  ConnectionsModule,
  ProviderAccountLifecycleFacade,
  ProviderCapabilitiesFacade,
  ProviderInboundSourceFacade,
} from '#modules/connections';
import { PlatformConnectorRuntime } from '../../src/modules/connections/infrastructure/platform-connector-runtime.js';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { RuntimeAllocation } from '../../src/modules/connections/application/provider-account-lifecycle.js';
import { openProviderAccountsFixture } from '../fixtures/provider-accounts.js';

const fingerprint = (value: string) => createHash('sha256').update(value).digest('hex');
const digest = () => fingerprint(randomUUID());
const volume = () => ({ id: randomUUID(), generation: randomUUID() });
const binding = { connectorId: 'native-controller', companyId: 'same-company', profile: 'private' };
const native = { ...binding, nativeAccountId: 'same-native-id' };
const connector = {
  ...binding,
  credentialRef: 'synthetic-selection-ref',
  serviceCredential: randomUUID(),
  origin: 'http://127.0.0.1:65500',
};
const providers = ['telegram', 'max', 'whatsapp'] as const;
type Provider = (typeof providers)[number];
type FixtureAccount = Awaited<ReturnType<typeof seed>>;

function resources(provider: Provider): RuntimeAllocation['route'] {
  const socket = { volume: volume(), path: '/api/provider.sock' as const, apiRelayId: digest() };
  if (provider === 'whatsapp') return { provider, socket };
  const tunnel = {
    holderId: digest(),
    namespaceId: randomUUID(),
    gatewayId: digest(),
    innerRelayId: digest(),
    outerRelayId: digest(),
    ipcVolume: volume(),
    resolver: { reference: randomUUID(), sha256: digest(), address: '10.19.1.1' },
    statusVolume: volume(),
  };
  if (provider === 'max') return { provider, socket, tunnel };
  return { provider, tcp: { networkId: digest(), address: '10.19.1.2', port: 8080 }, tunnel };
}

const assignments = new Map<FileHandle, RuntimeAllocation>();
const handles: FileHandle[] = [];
let ownerDirectory: string;
async function publish() {
  const temp = join(ownerDirectory, randomUUID());
  const document = JSON.stringify({ version: 1, allocations: [...assignments.values()] });
  await writeFile(temp, document, { mode: 0o600, flag: 'wx' });
  await rename(temp, join(ownerDirectory, 'inventory.json'));
}
const boot = { logger: false, abortOnError: false } as const;
let fixture: Awaited<ReturnType<typeof openProviderAccountsFixture>>;
const opened: { close(): Promise<unknown> }[] = [];
let app: INestApplicationContext;
let api: ProviderAccountLifecycleFacade;

beforeAll(async () => {
  fixture = await openProviderAccountsFixture();
  opened.push(fixture);
  vi.stubEnv('DATABASE_URL', fixture.access.database.runtimeUrl);
  vi.stubEnv(
    'MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS',
    JSON.stringify(providers.map((provider) => ({ ...connector, provider }))),
  );
  ownerDirectory = await mkdtemp('/tmp/mb4-runtime-owner-');
  vi.stubEnv('MESSAGEBOX_RUNTIME_INVENTORY_FILE', join(ownerDirectory, 'inventory.json'));
  app = await NestFactory.createApplicationContext(ConnectionsModule, boot);
  opened.push(app);
  api = app.get(ProviderAccountLifecycleFacade);
}, 45_000);

afterEach(async () => {
  assignments.clear();
  await Promise.all(handles.splice(0).map((handle) => handle.close()));
});
afterAll(async () => {
  try {
    await Promise.all(opened.map((resource) => resource.close()));
  } finally {
    vi.unstubAllEnvs();
    if (ownerDirectory) await rm(ownerDirectory, { recursive: true, force: true });
  }
});

async function seed(provider: Provider = 'telegram') {
  const tenant = await fixture.seed();
  const created = await fixture.create(tenant);
  const { connectorId, companyId, nativeAccountId, profile } = native;
  const key = [provider, connectorId, companyId, nativeAccountId, profile];
  const stored = JSON.stringify({ ...native, credentialRef: connector.credentialRef });
  const rows = await fixture.access.database.admin.query(
    'UPDATE connections.accounts SET provider=$1,native_binding=$2::jsonb WHERE tenant_id=$3 AND id=$4',
    [provider, stored, tenant.tenantId, created.id],
  );
  expect(rows.rowCount).toBe(1);
  const account = {
    provider,
    tenantId: tenant.tenantId,
    accountId: created.id,
    namespaceId: tenant.tenantId,
    workspaceRevision: 1,
    accountGeneration: created.accountGeneration,
    configRevision: created.configVersion,
    resourceRevision: created.resourceRevision,
    ...native,
    nativeIdentityFingerprint: fingerprint(JSON.stringify(key)),
  };
  const directory = await mkdtemp(join(ownerDirectory, 'instance-'));
  const controller = await open(directory, constants.O_RDONLY | constants.O_DIRECTORY);
  handles.push(controller);
  const info = await controller.stat({ bigint: true });
  const allocation: RuntimeAllocation = {
    purpose: 'native_process_lifecycle',
    controllerId: `posix-dir:${info.uid}:${info.dev}:${info.ino}`,
    allocationRevision: 1,
    runtimeEpoch: randomUUID(),
    account,
    connectorSelectionVersion: 0,
    stateVolume: volume(),
    registry: { reference: randomUUID(), identity: randomUUID(), revision: 1, sha256: digest() },
    route: resources(provider),
  };
  assignments.set(controller, allocation);
  await publish();
  return { tenant, account, controller, allocation };
}
const deadline = () => AbortSignal.timeout(3000);
function issue(target: FixtureAccount) {
  return api.openAssignedRuntime(target.controller, target.account, deadline());
}
async function assign(target: FixtureAccount, change: Partial<RuntimeAllocation> = {}) {
  assignments.set(target.controller, { ...target.allocation, ...change });
  await publish();
}
function check(target: FixtureAccount, permit: unknown, controller: object = target.controller) {
  return api.requireAssignedRuntime(controller, permit, deadline());
}
async function withSession<T>(
  target: FixtureAccount,
  mode: 'shared' | 'exclusive',
  work: (scope: TransactionScope, session: object) => Promise<T>,
) {
  const { tenantId, accountId } = target.account;
  const admission = await app
    .get(LocalCookieAuthenticationFacade)
    .verify({ cookie: 'mb_session=' + target.tenant.cookie, authorization: undefined });
  return app.get(TransactionRunner).run(
    {
      admission,
      operationId: randomUUID(),
      locks: [
        { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode },
        { rank: 20, namespace: 'connections-account', tenantId, resourceId: accountId, mode },
      ],
    },
    (scope) => work(scope, admission),
  );
}
it.each(providers)(
  'opens a cold %s account and rechecks its exact private resources in a new transaction',
  async (provider) => {
    const target = await seed(provider);
    const permit = await issue(target);
    expect(Object.keys(permit)).toEqual([]);
    const actual = await check(target, permit);
    expect(actual).toEqual(target.allocation);
    expect(JSON.stringify(actual)).not.toContain(connector.credentialRef);
    expect(JSON.stringify(actual)).not.toContain(connector.serviceCredential);
    actual.stateVolume.id = 'caller-changed-copy';
    expect(await check(target, permit)).toEqual(target.allocation);
  },
);
it('the stock module denies without a deployment owner even with a matching enabled connector', async () => {
  const target = await seed();
  await rm(join(ownerDirectory, 'inventory.json'));
  await expect(issue(target)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});
it('denies a foreign controller, copied permit and explicitly revoked permit', async () => {
  const target = await seed();
  const permit = await issue(target);
  await expect(check(target, permit, Object.freeze({}))).rejects.toThrow();
  await expect(check(target, { ...permit })).rejects.toThrow();
  expect(app.get(ProviderInboundSourceFacade).owns(permit)).toBe(false);
  const capabilities = app.get(ProviderCapabilitiesFacade);
  await expect(
    withSession(target, 'exclusive', (scope) => capabilities.revalidate(scope, permit)),
  ).rejects.toThrow();
  api.revokeRuntime({}, permit);
  expect(await check(target, permit)).toEqual(target.allocation);
  const runtime = app.get(PlatformConnectorRuntime);
  const resolve = runtime.resolve.bind(runtime);
  vi.spyOn(runtime, 'resolve').mockImplementationOnce((binding, signal) => {
    api.revokeRuntime(target.controller, permit);
    return resolve(binding, signal);
  });
  await expect(check(target, permit)).rejects.toThrow();
  await expect(check(target, permit)).rejects.toThrow();
});
it('denies the same account UUID under a different tenant and a foreign owner record on first issue', async () => {
  const target = await seed();
  const other = await seed();
  const permit = await issue(target);
  const foreign = { ...target.account, tenantId: other.account.tenantId };
  await expect(api.openAssignedRuntime(target.controller, foreign, deadline())).rejects.toThrow();
  await expect(check(other, permit)).rejects.toThrow();
  await expect(
    api.openAssignedRuntime(target.controller, other.account, deadline()),
  ).rejects.toThrow();
  assignments.set(target.controller, other.allocation);
  await publish();
  await expect(issue(target)).rejects.toThrow();
});
it('checks current DB revisions, active workspace and native identity against the independent record', async () => {
  const target = await seed();
  for (const change of [
    { accountGeneration: 1 },
    { resourceRevision: 2 },
    { configRevision: 1 },
    { namespaceId: randomUUID() },
    { workspaceRevision: 2 },
    { nativeIdentityFingerprint: digest() },
  ]) {
    await assign(target, { account: { ...target.account, ...change } });
    await expect(issue(target)).rejects.toThrow();
  }
  await assign(target, { connectorSelectionVersion: 1 });
  await expect(issue(target)).rejects.toThrow();
  await assign(target);
  const permit = await issue(target);
  await fixture.change(target.tenant, target.account.accountId, {
    kind: 'rename',
    name: 'Updated',
    expectedVersion: 0,
  });
  await expect(check(target, permit)).rejects.toThrow();
});
it('rejects substitutions in the process, registry and each tunnel role before reuse', async () => {
  const target = await seed('max');
  const route = target.allocation.route;
  const replacement = resources('max');
  if (route.provider !== 'max' || replacement.provider !== 'max') throw new Error('Expected MAX');
  const statusVolume = { ...route.tunnel.statusVolume, generation: randomUUID() };
  const changed: Partial<RuntimeAllocation>[] = [
    { stateVolume: volume() },
    { registry: { ...target.allocation.registry, sha256: digest() } },
    { allocationRevision: 2 },
    { runtimeEpoch: randomUUID() },
    { controllerId: randomUUID() },
    { route: { ...route, socket: { ...route.socket, volume: volume() } } },
    { route: { ...route, socket: { ...route.socket, apiRelayId: digest() } } },
    ...Object.entries(replacement.tunnel).map(([role, change]) => ({
      route: { ...route, tunnel: { ...route.tunnel, [role]: change } },
    })),
    { route: { ...route, tunnel: { ...route.tunnel, statusVolume } } },
  ];
  for (const change of changed) {
    await assign(target);
    const permit = await issue(target);
    await assign(target, change);
    await expect(check(target, permit)).rejects.toThrow();
  }
  await assign(target);
  const permit = await issue(target);
  assignments.delete(target.controller);
  await publish();
  await expect(check(target, permit)).rejects.toThrow();
  await assign(target);
  await expect(check(target, permit)).rejects.toThrow();
}, 30_000);
it('denies stopped and unresolved accounts, and cannot issue on shared fences', async () => {
  const target = await seed();
  await expect(
    withSession(target, 'shared', (scope) =>
      api.openRuntime(scope, target.controller, target.account.accountId, deadline()),
    ),
  ).rejects.toThrow();
  const permit = await issue(target);
  await fixture.change(target.tenant, target.account.accountId, {
    kind: 'set_enabled',
    enabled: false,
    expectedVersion: 0,
  });
  await expect(check(target, permit)).rejects.toThrow();
  await expect(issue(target)).rejects.toThrow();
  const pending = await seed();
  await fixture.access.database.admin.query(
    "INSERT INTO connections.stop_intents(id,tenant_id,account_id,account_generation,reason,state) VALUES($1,$2,$3,0,'disable','unknown')",
    [randomUUID(), pending.account.tenantId, pending.account.accountId],
  );
  await expect(issue(pending)).rejects.toThrow();
});

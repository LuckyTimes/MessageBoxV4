import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import {
  TelegramCompanySettingsResponse,
  ProviderAuthActionResponse,
  MessageBoxApiError,
} from '@app/contracts';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';
import { prepareSessionCsrf } from '../fixtures/provider-account-administration-http.js';
import type { AccessScenario } from '../fixtures/access.js';

interface StockFixture {
  effects(): Promise<readonly string[]>;
  setPair(tenantId: string, pair: { appId: number; appHash: string }): Promise<void>;
  close(): Promise<void>;
  request(options: RequestOptions): Promise<Response>;
  countAudit(actor: AccessScenario, version: string | null): Promise<number>;
  bindAccount(tenantId: string, accountId: string, profile: string): Promise<unknown>;
  files(tenantId: string): Promise<string[]>;
  testWrongMode(tenantId: string, read: () => Promise<void>): Promise<void>;
  verifyIsolation(a: string, b: string): Promise<void>;
  seal(tenantIds: readonly string[], secrets: readonly string[]): Promise<void>;
  rejectAuditOnNextSave(): Promise<void>;
  loseCommitAcknowledgement(): Promise<void>;
  restore(): Promise<number | null>;
}

type OpenStockFixture = (input: {
  runtimeUrl: string;
  privateRoot: string;
  accountHash: string;
  canary: string;
  admin: ProviderAccountsFixture['access']['database']['admin'];
}) => Promise<StockFixture>;

const supportPath = new URL(
  '../../../../.cache/messagebox-v4/MB4-078/telegram-company-settings-20261201/stock-fixture.mjs',
  import.meta.url,
);
const support: unknown = createRequire(import.meta.url)(supportPath.pathname);
const { openStockTelegramFixture } = z
  .object({
    openStockTelegramFixture: z.custom<OpenStockFixture>((value) => typeof value === 'function'),
  })
  .parse(support);
const root = new URL(
  '../../../../.cache/messagebox-v4/MB4-078/telegram-storage-' + randomUUID(),
  import.meta.url,
).pathname;
const firstHash = randomBytes(16).toString('hex');
const otherHash = randomBytes(16).toString('hex');
const accountHash = randomBytes(16).toString('hex');
const canary = randomBytes(32).toString('hex');
let accounts: ProviderAccountsFixture;
let stock: StockFixture;
let a: AccessScenario;
let b: AccessScenario;
let manager: AccessScenario;
const cleanup: (() => Promise<unknown>)[] = [];

beforeAll(async () => {
  accounts = await openProviderAccountsFixture();
  cleanup.push(() => accounts.close());
  const admin = accounts.access.database.admin;
  manager = await accounts.access.seed({ role: 'manager', actorOwner: false });
  a = await accounts.controller(manager);
  b = await accounts.access.seed({ role: 'tenant_admin', actorOwner: true });
  await admin.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',1)",
    [randomUUID(), a.tenantId, a.actorId],
  );
  await Promise.all([a, b, manager].map((actor) => prepareSessionCsrf(admin, actor)));
  await mkdir(root, { mode: 0o700, recursive: true });
  stock = await openStockTelegramFixture({
    runtimeUrl: accounts.access.database.runtimeUrl,
    privateRoot: root,
    accountHash,
    canary,
    admin,
  });
  cleanup.push(() => stock.close());
}, 30000);

afterAll(async () => {
  try {
    for (const close of cleanup.reverse()) await close();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 30000);

function session(actor: AccessScenario): Headers {
  return new Headers({
    cookie: 'mb_session=' + actor.cookie,
    origin: 'http://localhost',
    'x-csrf-token': deriveLocalSessionCsrf(actor.cookie),
  });
}
type RequestOptions = Readonly<{
  path?: string;
  body?: unknown;
  headers: Headers;
  method?: string;
}>;
function request(actor: AccessScenario, options: Partial<RequestOptions> = {}) {
  return stock.request({ ...options, headers: options.headers ?? session(actor) });
}
function change(id: number, version: string | null, hash?: string) {
  return { api_id: id, expected_config_version: version, api_hash: hash };
}
async function metadata(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return TelegramCompanySettingsResponse.parse(await response.json());
}
async function error(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
const current = (actor: AccessScenario) => request(actor).then(metadata);
const save = async (actor: AccessScenario, id: number, hash: string) =>
  metadata(await request(actor, { body: change(id, (await current(actor)).config_version, hash) }));
async function nativeAccount(actor: AccessScenario, profile: string): Promise<string> {
  const account = await accounts.create(actor);
  await stock.bindAccount(actor.tenantId, account.id, profile);
  return account.id;
}
async function accountAction(
  actor: AccessScenario,
  accountId: string,
  action: string,
  body: unknown,
) {
  const path = '/api/v1/provider-accounts/' + accountId + '/auth/' + action;
  const response = await request(actor, { path, body, method: 'POST' });
  expect(response.status).toBe(201);
  return ProviderAuthActionResponse.parse(await response.json()).state;
}

it('returns empty metadata and rejects a first or changed ID without a supplied hash', async () => {
  expect(await current(a)).toEqual({ api_id: null, hash_configured: false, config_version: null });
  await error(await request(a, { body: change(11, null) }), 422, 'VALIDATION_FAILED');
  const first = await save(a, 11, firstHash);
  const missingHash = await request(a, { body: change(12, first.config_version) });
  await error(missingHash, 422, 'VALIDATION_FAILED');
  expect(await current(a)).toEqual(first);
  const changed = await save(a, 12, firstHash);
  expect(changed.api_id).toBe(12);
  const sameId = await metadata(await request(a, { body: change(12, changed.config_version) }));
  expect(sameId.hash_configured).toBe(true);
});

it.each([
  ['origin', null],
  ['origin', 'http://localhost/'],
  ['origin', 'https://foreign.invalid'],
  ['x-csrf-token', null],
  ['x-csrf-token', 'foreign'],
  ['authorization', 'Bearer synthetic'],
] as const)('rejects invalid %s value %s', async (header, value) => {
  const headers = session(a);
  if (value === null) headers.delete(header);
  else headers.set(header, value);
  const response = await request(a, {
    headers,
    body: change(15, (await current(a)).config_version, otherHash),
  });
  expect([401, 403].includes(response.status)).toBe(true);
  expect(response.headers.get('cache-control')).toBe('no-store');
});

it('denies a manager, a foreign session CSRF, bearer mixing and tenant selectors', async () => {
  await error(await request(manager), 403, 'ACCESS_DENIED');
  const body = change(13, (await current(a)).config_version, canary.slice(0, 32));
  await error(await request(manager, { body }), 403, 'ACCESS_DENIED');
  const headers = session(a);
  headers.set('x-csrf-token', deriveLocalSessionCsrf(b.cookie));
  expect((await request(a, { headers, body })).status).toBe(403);
  headers.set('authorization', 'Bearer synthetic');
  expect((await request(a, { headers })).status).toBe(403);
  await error(
    await request(a, { body: { ...body, tenant_id: b.tenantId } }),
    400,
    'VALIDATION_FAILED',
  );
  await error(
    await request(a, { path: '/api/v1/settings/telegram-app?tenant=' + b.tenantId }),
    400,
    'VALIDATION_FAILED',
  );
});

it('accepts one concurrent initial save and one concurrent replacement without cross-tenant state', async () => {
  const previous = await current(a);
  expect(
    (await accountAction(b, await nativeAccount(b, 'demand'), 'start', { expectedRevision: 0 }))
      .phase,
  ).toBe('credentials_required');
  const compete = async (version: string | null) => {
    const responses = await Promise.all(
      [31, 32].map((id) => request(b, { body: change(id, version, otherHash) })),
    );
    const [winner, loser] = responses.sort((x, y) => x.status - y.status);
    if (!winner || !loser) throw new Error('Missing concurrent responses');
    await error(loser, 409, 'VERSION_CONFLICT');
    const changed = await metadata(winner);
    expect(await current(b)).toEqual(changed);
    return changed.config_version;
  };
  await compete(await compete(null));
  expect(await current(a)).toEqual(previous);
});

it('rolls back both metadata and staged audit and removes the known orphan', async () => {
  const previous = await current(a);
  const before = await stock.files(a.tenantId);
  await stock.rejectAuditOnNextSave();
  try {
    await error(
      await request(a, { body: change(14, previous.config_version, otherHash) }),
      503,
      'DEPENDENCY_UNAVAILABLE',
    );
  } finally {
    await stock.restore();
  }
  expect(await current(a)).toEqual(previous);
  expect(await stock.files(a.tenantId)).toEqual(before);
});

it('recovers the committed metadata with GET after losing the actual PostgreSQL COMMIT acknowledgement', async () => {
  const names = await stock.files(a.tenantId);
  const previous = await current(a);
  await stock.loseCommitAcknowledgement();
  const response = await request(a, {
    body: change(41, previous.config_version, firstHash),
  }).finally(async () => {
    expect(await stock.restore()).toBe(1);
  });
  await error(response, 409, 'COMMAND_OUTCOME_UNKNOWN');
  const recovered = await current(a);
  expect(recovered.api_id).toBe(41);
  expect(recovered.config_version).not.toBe(previous.config_version);
  expect((await stock.files(a.tenantId)).length).toBe(names.length + 1);
  expect(await stock.countAudit(a, recovered.config_version)).toBe(1);
});

it('rejects a wrong-mode active file and preserves its version when storage recovers', async () => {
  const stored = await save(b, 61, otherHash);
  await stock.testWrongMode(b.tenantId, async () =>
    error(await request(b), 503, 'DEPENDENCY_UNAVAILABLE'),
  );
  expect(await current(b)).toEqual(stored);
});

it('supplies a private pair for the exact owning Telegram start and preserves established account state', async () => {
  await stock.setPair(a.tenantId, { appId: 41, appHash: firstHash });
  await stock.setPair(b.tenantId, { appId: 61, appHash: otherHash });
  const aId = await nativeAccount(a, 'demand');
  const bId = await nativeAccount(b, 'demand');
  const first = await accountAction(a, aId, 'start', { expectedRevision: 0 });
  expect(first.phase).toBe('connected');
  expect(first.credentialsConfigured).toBe(false);
  expect((await accountAction(b, bId, 'start', { expectedRevision: 0 })).phase).toBe('connected');
  const count = (await stock.effects()).length;
  await save(a, 42, otherHash);
  expect(await accountAction(a, aId, 'start', { expectedRevision: first.revision })).toEqual(first);
  expect(await stock.effects()).toHaveLength(count);
  const ownId = await nativeAccount(a, 'no-demand');
  const configured = await accountAction(a, ownId, 'credentials', {
    expectedRevision: 0,
    appId: 999,
    appHash: accountHash,
  });
  expect(
    (await accountAction(a, ownId, 'start', { expectedRevision: configured.revision }))
      .credentialsConfigured,
  ).toBe(true);
  expect((await stock.effects()).slice(0, 5)).toEqual([
    'optional:demand',
    'supplied:true',
    'optional:demand',
    'supplied:true',
    'account:true',
  ]);
});

it.each([
  ['no-demand', 'credentials_required', ['optional:no-demand']],
  ['partial', 'uncertain', ['optional:partial']],
  ['deny', 'uncertain', []],
] as const)('does not disclose the pair on %s', async (profile, phase, expectedEffects) => {
  const count = (await stock.effects()).length;
  const id = await nativeAccount(a, profile);
  expect((await accountAction(a, id, 'start', { expectedRevision: 0 })).phase).toBe(phase);
  expect((await stock.effects()).slice(count)).toEqual(expectedEffects);
});

it('seals Audit and structured diagnostics without secret values or private references', async () => {
  await stock.seal(
    [a.tenantId, b.tenantId],
    [firstHash, otherHash, accountHash, canary, canary.slice(0, 32)],
  );
});

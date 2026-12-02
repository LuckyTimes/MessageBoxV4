import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { AppConfig } from '#platform/config/app-config';
import { ReadConnectorOperations } from '../../src/modules/connections/application/connector-operations.js';
import {
  BoundConnectorRuntimeHealth,
  EncryptedConnectorLogCursor,
  SafeConnectorLogJournal,
  type AuditAccountLogSource,
  type ConnectorRuntimeHealthSource,
} from '../../src/modules/connections/infrastructure/connector-operations-adapter.js';
import type { ConnectorLogFilter } from '../../src/modules/connections/domain/connector-operations.js';
import { PrivateProviderCapabilityTransport } from '../../src/modules/connections/infrastructure/provider-private-capability-transport.js';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import { openProviderAccountResourceFixture } from '../fixtures/provider-account-resource.js';
import {
  ProviderContractHttpFixture,
  type HttpAccount,
} from '../fixtures/provider-contract-http.js';
import {
  SyntheticCapabilityTransport,
  rawCapabilities,
} from '../fixtures/provider-capabilities.fixture.js';
import type { AccessScenario } from '../fixtures/access.js';

vi.setConfig({ testTimeout: 20_000 });

let fixture: ProviderContractHttpFixture;
let closeFixture: (() => Promise<unknown>) | undefined;
let a: HttpAccount;
let b: HttpAccount;
let anotherAccount: string;
let anotherActor: AccessScenario;
let operations: ReadConnectorOperations;
let cursorTime: number;
const runtime = vi.fn<ConnectorRuntimeHealthSource['read']>();
const journal = vi.fn<AuditAccountLogSource['read']>();
const canary = 'synthetic-private-qr-code-hash-payload-peer';
const headers = (actor: AccessScenario) => ({
  cookie: 'mb_session=' + actor.cookie,
  authorization: undefined,
});
type RuntimeBinding = Parameters<ConnectorRuntimeHealthSource['read']>[0];
const ready = (binding: RuntimeBinding) => ({
  binding,
  runtimeEpoch: 'synthetic-current-epoch',
  readiness: 'ready',
});
const denies = (work: Promise<unknown>, code: string) =>
  expect(work).rejects.toMatchObject({ code });
function row(i: number, account = a) {
  return {
    accountId: account.account.id,
    tenantId: account.account.tenantId,
    occurredAt: '2026-11-28T00:00:00.000001Z',
    id: '10000000-0000-4000-8000-' + String(i).padStart(12, '0'),
    level: ['error', 'info', 'warning'][i % 3],
    operation: 'auth_command',
    direction: 'system',
    outcome: 'error',
    code: 'connector_unavailable',
    httpStatus: 503,
  };
}
const evidenceRows = () => Array.from({ length: 103 }, (_, i) => row(103 - i));

function installJournal(rows = evidenceRows()): void {
  journal.mockImplementation((scope, { accountId, level, after, limit }) => {
    const key = (entry: { id: string; occurredAt: string }) => entry.occurredAt + entry.id;
    const selected = rows.filter(
      (entry) =>
        entry.tenantId === scope.tenantId &&
        entry.accountId === accountId &&
        (level === 'all' || entry.level === level) &&
        (!after || key(entry) < key(after)),
    );
    return Promise.resolve(selected.slice(0, limit));
  });
}

function health(actor = a.owner, id = a.account.id) {
  return operations.health(headers(actor), id, new AbortController().signal);
}
function logs(
  cursor?: string,
  actor = a.owner,
  id = a.account.id,
  level: ConnectorLogFilter = 'all',
) {
  const query = cursor === undefined ? { level } : { level, cursor };
  return operations.logs(headers(actor), id, query, new AbortController().signal);
}
async function firstCursor(): Promise<string> {
  const page = await logs();
  if (!page.nextCursor) throw new Error('Expected fixture continuation');
  return page.nextCursor;
}
async function rename(): Promise<void> {
  const accounts = fixture.resources.accounts;
  const current = await accounts.read(a.owner, a.account.id);
  if (!current) throw new Error('Expected fixture account');
  await accounts.change(a.owner, current.id, {
    kind: 'rename',
    name: `New fixture name ${current.configVersion}`,
    expectedVersion: current.configVersion,
  });
}

beforeAll(async () => {
  fixture = new ProviderContractHttpFixture(
    await openProviderAccountResourceFixture(),
    'authority',
  );
  closeFixture = () => fixture.resources.close();
  a = await fixture.seed('telegram');
  b = await fixture.seed('whatsapp', 'manager');
  anotherAccount = (await fixture.resources.accounts.create(a.owner)).id;
  anotherActor = await fixture.resources.controller(a.owner);
  const { authentication, facade, runner } = fixture.resources.accounts.access.services;
  const key = Buffer.alloc(32, 72).toString('base64url');
  operations = new ReadConnectorOperations({
    accounts: fixture.resources.accounts.facade,
    access: facade,
    authentication,
    cookies: new CurrentLocalCookieAuthentication(
      authentication,
      {
        require: () => Promise.reject(new Error('Unexpected mutation')),
      },
      new AppConfig({ DATABASE_URL: fixture.resources.accounts.access.database.runtimeUrl }),
    ),
    transactions: runner,
    capabilities: fixture.resources.capabilities,
    runtime: new BoundConnectorRuntimeHealth({ read: runtime }),
    journal: new SafeConnectorLogJournal({ read: journal }),
    cursors: new EncryptedConnectorLogCursor(key, () => cursorTime),
  });
});
beforeEach(() => {
  cursorTime = Date.now();
  runtime.mockReset().mockImplementation((binding) => Promise.resolve(ready(binding)));
  journal.mockReset().mockResolvedValue([]);
  const transport = new SyntheticCapabilityTransport();
  transport.payload = rawCapabilities({
    incoming: { text: false },
    outgoing: { text: true },
    delivery_receipts: true,
    read_receipts: true,
  });
  vi.spyOn(PrivateProviderCapabilityTransport.prototype, 'readCapabilities').mockImplementation(
    (binding, signal) => transport.readCapabilities(binding, signal),
  );
});
afterAll(async () => {
  await closeFixture?.();
});

it('A01 keeps runtime ready, disconnected and ownership facts independent', async () => {
  const id = b.account.id;
  await fixture.setNative(b.owner, id, { provider: 'whatsapp', connected: false });
  try {
    const before = await fixture.resources.accounts.read(b.owner, id);
    const result = await health(b.owner, id);
    expect(result).toMatchObject({ connected: false, runtimeReadiness: 'ready' });
    expect(await fixture.resources.accounts.read(b.owner, id)).toEqual(before);
  } finally {
    await fixture.setNative(b.owner, id, { provider: 'whatsapp', connected: true });
  }
});

it.each([
  ['A02', 'telegram', false, true],
  ['A03', 'whatsapp', true, false],
  ['A04', 'max', false, false],
] as const)(
  '%s preserves directed %s support and receipt distinctions',
  async (_id, provider, delivered, read) => {
    await fixture.setNative(a.owner, a.account.id, { provider, connected: true });
    try {
      const result = await health();
      const facts = result.capabilities.facts.filter((fact) => fact.chatKind === 'direct');
      const support = (operation: string, direction: 'incoming' | 'outgoing' = 'incoming') =>
        facts.find((fact) => fact.operation === operation && fact.direction === direction)?.support;
      expect(support('message.text')).toBe(false);
      expect(support('message.text', 'outgoing')).toBe(true);
      expect(support('receipt.delivered')).toBe(delivered);
      expect(support('receipt.recipient_read')).toBe(read);
      expect(support('history.archive_import')).toBeNull();
    } finally {
      await fixture.setNative(a.owner, a.account.id, { provider: 'telegram', connected: true });
    }
  },
);

it('A05 keeps failed or foreign runtime observations unknown without changing account facts', async () => {
  const capabilities = vi.mocked(PrivateProviderCapabilityTransport.prototype.readCapabilities);
  capabilities.mockResolvedValue({ status: 'unavailable' });
  runtime
    .mockImplementationOnce((binding) =>
      Promise.resolve(ready({ ...binding, accountId: anotherAccount })),
    )
    .mockRejectedValueOnce(new Error(canary));
  const snapshots = [
    await health(),
    await health(),
    await health(a.owner, anotherAccount),
  ] as const;
  expect(snapshots.map((item) => item.runtimeReadiness)).toEqual(['unknown', 'unknown', 'unknown']);
  expect(snapshots[0].capabilities.facts.every((fact) => fact.support === null)).toBe(true);
  expect(snapshots.map((item) => item.connected)).toEqual([true, true, null]);
  expect(runtime).toHaveBeenCalledTimes(2);
});

it('A07 refuses late health after the owning account revision changes', async () => {
  const entered = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const transport = new SyntheticCapabilityTransport();
  vi.mocked(PrivateProviderCapabilityTransport.prototype.readCapabilities).mockImplementationOnce(
    async (binding, signal) => {
      entered.resolve(undefined);
      await release.promise;
      return transport.readCapabilities(binding, signal);
    },
  );
  const result = health().catch((error: unknown) => error);
  try {
    await entered.promise;
    await rename();
  } finally {
    release.resolve(undefined);
  }
  expect(await result).toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});

it('A08 refuses foreign accounts, a manager and a dialog token before data reads', async () => {
  await denies(logs(undefined, a.owner, b.account.id), 'RESOURCE_UNAVAILABLE');
  await denies(logs(undefined, b.scenario, b.account.id), 'ACCESS_DENIED');
  await denies(health(b.scenario, b.account.id), 'ACCESS_DENIED');
  const token = { cookie: undefined, authorization: 'Bearer ' + canary };
  await denies(
    operations.health(token, a.account.id, new AbortController().signal),
    'ACCESS_DENIED',
  );
  expect([...journal.mock.calls, ...runtime.mock.calls]).toHaveLength(0);
});

it('A09 paginates equal timestamps 50/50/3 across append and refresh', async () => {
  const rows = evidenceRows();
  installJournal(rows);
  const first = await logs();
  const newest = { ...row(104), occurredAt: '2026-11-28T00:00:00.000002Z' };
  rows.unshift(newest);
  const second = await logs(first.nextCursor ?? undefined);
  const third = await logs(second.nextCursor ?? undefined);
  expect([first.items.length, second.items.length, third.items.length]).toEqual([50, 50, 3]);
  const ids = [...first.items, ...second.items, ...third.items].map(({ id }) => id);
  expect(ids).toEqual(evidenceRows().map(({ id }) => id));
  expect((await logs()).items[0]?.id).toBe(newest.id);
});

it.each(['info', 'warning', 'error'] as const)(
  'A10 filters %s within tenant and account',
  async (level) => {
    const rows = evidenceRows();
    installJournal([...rows, row(200, b)]);
    const page = await logs(undefined, a.owner, a.account.id, level);
    expect(page.items).toHaveLength(rows.filter((entry) => entry.level === level).length);
  },
);

it('A11 binds cursors to actor, tenant, account and filter', async () => {
  installJournal();
  const cursor = await firstCursor();
  const expired = 'CURSOR_EXPIRED';
  await denies(logs(cursor, anotherActor), expired);
  await denies(logs(cursor, b.owner, b.account.id), expired);
  await denies(logs(cursor, a.owner, anotherAccount), expired);
  await denies(logs(cursor, a.owner, a.account.id, 'error'), expired);
  expect(journal).toHaveBeenCalledTimes(1);
});

it('A12 refuses tampering, expiry at one hour and stale revisions', async () => {
  installJournal();
  const first = await firstCursor();
  const altered = first.slice(0, 4) + (first[4] === 'A' ? 'B' : 'A') + first.slice(5);
  const expired = 'CURSOR_EXPIRED';
  await denies(logs(altered), expired);
  cursorTime += 3_599_999;
  const next = (await logs(first)).nextCursor;
  cursorTime += 1;
  await denies(logs(next ?? undefined), expired);
  cursorTime -= 3_600_000;
  await rename();
  await denies(logs(first), expired);
});

it('A13 masks raw log fields and source failures and discards wrong-tenant rows', async () => {
  const privateFields = { qr: canary, hash: canary, payload: canary, peerId: canary };
  journal.mockResolvedValueOnce([{ ...row(1), ...privateFields, code: canary, httpStatus: 601 }]);
  const page = await logs();
  expect(page.items[0]).toMatchObject({ code: 'operation_rejected', httpStatus: null });
  expect(JSON.stringify(page)).not.toContain(canary);
  journal.mockRejectedValueOnce(new Error(canary)).mockResolvedValueOnce([row(1, b)]);
  await expect(logs()).rejects.toThrow('Account diagnostics are unavailable.');
  await denies(logs(), 'DEPENDENCY_UNAVAILABLE');
  await expect(logs()).resolves.toEqual({ items: [], nextCursor: null });
});

it('A14 suppresses a journal page completed after cancellation', async () => {
  const request = new AbortController();
  journal.mockImplementationOnce(() => {
    request.abort();
    return Promise.resolve([row(1)]);
  });
  const page = operations.logs(headers(a.owner), a.account.id, { level: 'all' }, request.signal);
  await denies(page, 'DEPENDENCY_UNAVAILABLE');
});

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxProviderAccountHealthResponse,
  MessageBoxProviderAccountHealthWithHistoryResponse,
} from '@app/contracts';
import { ProviderCapabilitiesFacade, type NativeInboundEnvelope } from '#modules/connections';
import {
  inboundCase,
  messageOf,
  pageWith,
  successful,
  type InboundCase,
} from '../fixtures/inbound-ingest-assertions.js';
import { assignedInboundHistory, inboundRouteAuthors } from '../fixtures/inbound-ingest-events.js';
import { eventBase } from '../fixtures/inbound-ingest-event-values.js';
import {
  openInboundHttpFixture,
  type InboundHttpFixture,
} from '../fixtures/inbound-ingest-http.js';
import { z } from 'zod';

const root = new URL('../../../../', import.meta.url);
const evidence = new URL('.cache/messagebox-v4/MB4-048/maximum-page-20261127/', root);
const admissionSha256 = '186e4849527dedc9be20b55a9080cd0a506c4e35a99fb77f6cf31a898b4bcdcc';
const caseNames = z.array(z.string()).length(52);
const receiptSchema = z.object({
  generation: z.literal('mb4-048-20261127-maximum-page'),
  runnerSha256: z.string().regex(/^[a-f0-9]{64}$/u),
  cases: caseNames,
});
const childOutput = z.object({ stdout: z.string(), stderr: z.string() });
const execute = promisify(execFile);

async function readPinned(url: URL, expected: string, label: string): Promise<string> {
  const bytes = await readFile(url);
  expect(createHash('sha256').update(bytes).digest('hex'), label).toBe(expected);
  return bytes.toString('utf8');
}

async function executeMatrix(runner: URL): Promise<string[]> {
  const child = await execute(
    process.execPath,
    [fileURLToPath(runner), 'matrix', admissionSha256],
    { cwd: fileURLToPath(root), timeout: 100_000, maxBuffer: 1024 * 1024, encoding: 'utf8' },
  ).catch((error: unknown) => {
    const output = childOutput.safeParse(error);
    if (output.success) {
      process.stdout.write(output.data.stdout);
      process.stderr.write(output.data.stderr);
    }
    throw error;
  });
  process.stdout.write(child.stdout);
  const finalLine = child.stdout.trimEnd().split('\n').at(-1);
  return caseNames.parse(JSON.parse(finalLine ?? 'null'));
}

it('persists admitted inbound events through actual compiled HTTP/PG before ACK and reconciles replay', async () => {
  const rawReceipt = await readPinned(
    new URL('admission.json', evidence),
    admissionSha256,
    'Unapproved MB4-048 receipt',
  );
  const receipt = receiptSchema.parse(JSON.parse(rawReceipt));
  const runner = new URL('run.mjs', evidence);
  await readPinned(runner, receipt.runnerSha256, 'Unapproved MB4-048 runner');
  expect(await executeMatrix(runner)).toEqual(receipt.cases);
}, 120_000);

it(
  'DR-09 keeps the assigned group across sessionless live delivery and replay',
  assignedInboundHistory,
  30_000,
);
it('DR-09 infers an absent sender only for a verified direct peer', inboundRouteAuthors, 30_000);
type HistoryEvent = Extract<NativeInboundEnvelope, { kind: 'history' }>;
const historyCanary = 'private-fixture-history-details';
const unknownHistory = { freshness: 'unknown', state: null, observedAt: null };
const staleHistory = { freshness: 'stale', state: null, observedAt: null };
const historyTime = '2090-01-02T00:00:00.000002Z';

function historyEvent(
  c: InboundCase,
  eventId: string,
  occurredAt: string,
  state: HistoryEvent['payload']['state'] = 'partial',
): HistoryEvent {
  return {
    ...eventBase(c),
    event_id: eventId,
    occurred_at: occurredAt,
    kind: 'history',
    payload: { state, limitation: historyCanary, error: null },
  };
}

async function ingest(
  f: InboundHttpFixture,
  c: InboundCase,
  event: NativeInboundEnvelope,
  cursor: string,
): Promise<void> {
  const ackCount = f.state.acks;
  f.state.page = pageWith(c, [event], cursor);
  await successful(f, c);
  expect(f.state.acks).toBe(ackCount + 1);
}

async function fetchHealth(
  f: InboundHttpFixture,
  accountId: string,
  cookie: string,
  query = '?include=history',
) {
  const base = await f.app.getUrl();
  const response = await fetch(
    base + '/api/v1/provider-accounts/' + accountId + '/health' + query,
    {
      headers: { Cookie: 'mb_session=' + cookie },
    },
  );
  const body: unknown = await response.json();
  return { status: response.status, cache: response.headers.get('cache-control'), body };
}

async function readHistory(f: InboundHttpFixture, c: InboundCase) {
  const response = await fetchHealth(f, c.origin.accountId, c.scenario.actor.cookie);
  expect(response).toMatchObject({ status: 200, cache: 'no-store' });
  expect(JSON.stringify(response.body)).not.toContain(historyCanary);
  expect(JSON.stringify(response.body)).not.toContain(c.origin.connectorId);
  return MessageBoxProviderAccountHealthWithHistoryResponse.parse(response.body);
}

async function rotateHistoryBinding(f: InboundHttpFixture, c: InboundCase) {
  const origin = {
    ...c.origin,
    accountGeneration: c.origin.accountGeneration + 1,
    resourceRevision: c.origin.resourceRevision + 1,
  };
  const changed = await f.gateway.auth.database.admin.query(
    'UPDATE connections.accounts SET account_generation=$3, resource_revision=$4 WHERE tenant_id=$1 AND id=$2',
    [origin.tenantId, origin.accountId, origin.accountGeneration, origin.resourceRevision],
  );
  expect(changed.rowCount).toBe(1);
  f.source.change(f.reference(origin.tenantId), { origin });
}

describe('UI-035 account history in health', () => {
  let http: InboundHttpFixture;

  beforeAll(async () => {
    const opened = await openInboundHttpFixture();
    http = opened;
    return () => opened.close();
  }, 30_000);

  it.each(['telegram', 'whatsapp', 'max'] as const)(
    'UI-035 reads the latest confirmed %s observation across refresh, replay and rebind',
    async (provider) => {
      const c = await inboundCase(http, '2026-01-01T00:00:00Z', provider);
      const seen = historyEvent(c, 'observed', historyTime);
      const current = { freshness: 'current', state: 'partial', observedAt: historyTime };
      expect((await readHistory(http, c)).history).toEqual(unknownHistory);

      await ingest(http, c, seen, 'history:1');
      expect((await readHistory(http, c)).history).toEqual(current);

      const late = historyEvent(c, 'late', '2090-01-02T01:00:00.000001+01:00', 'complete');
      const tied = historyEvent(c, 'same-time', '2090-01-02T01:00:00.000002+01:00', 'failed');
      await ingest(http, c, late, 'history:2');
      await ingest(http, c, tied, 'history:3');
      await ingest(http, c, seen, 'history:4');

      const polls = http.state.polls;
      const { history, ...health } = await readHistory(http, c);
      const legacy = await fetchHealth(http, c.origin.accountId, c.scenario.actor.cookie, '');
      expect(legacy).toMatchObject({ status: 200, cache: 'no-store' });
      expect(MessageBoxProviderAccountHealthResponse.parse(legacy.body)).toEqual(health);
      expect(health.provider).toBe(provider);
      expect(history).toEqual(current);
      expect(http.state.polls).toBe(polls);

      await rotateHistoryBinding(http, c);
      expect((await readHistory(http, c)).history).toEqual(staleHistory);
      await ingest(http, c, seen, 'history:5');
      expect((await readHistory(http, c)).history).toEqual(staleHistory);

      const renewed = historyEvent(c, 'renewed', '2090-01-02T00:00:00.000003Z', 'loading');
      await ingest(http, c, renewed, 'history:6');
      expect((await readHistory(http, c)).history).toEqual({
        freshness: 'current',
        state: 'loading',
        observedAt: renewed.occurred_at,
      });
    },
    30_000,
  );

  it('UI-035 rejects a health refresh when the binding changes during the probe', async () => {
    const c = await inboundCase(http);
    await ingest(http, c, historyEvent(c, 'observed', historyTime), 'history:race');
    const capabilities = http.app.get(ProviderCapabilitiesFacade);
    const observe = capabilities.observe.bind(capabilities);
    const entered = Promise.withResolvers<undefined>();
    const resumed = Promise.withResolvers<undefined>();
    vi.spyOn(capabilities, 'observe').mockImplementationOnce(async (handle, signal) => {
      entered.resolve(undefined);
      await resumed.promise;
      return observe(handle, signal);
    });

    const refresh = fetchHealth(http, c.origin.accountId, c.scenario.actor.cookie);
    try {
      await Promise.race([
        entered.promise,
        refresh.then(({ status }) => {
          throw new Error('Health finished before the probe: ' + String(status));
        }),
      ]);
      await rotateHistoryBinding(http, c);
    } finally {
      resumed.resolve(undefined);
    }

    const rejected = await refresh;
    expect(rejected.status).toBe(404);
    expect(MessageBoxApiError.parse(rejected.body).error.code).toBe('RESOURCE_UNAVAILABLE');
  }, 30_000);

  it('UI-035 leaves legacy inbox history and pre-cutoff messages unprojected', async () => {
    const c = await inboundCase(http, '2026-01-01T00:00:00Z');
    const beforeCutoff = '2025-12-31T23:59:59Z';
    const message = messageOf(c);
    await ingest(
      http,
      c,
      {
        ...message,
        occurred_at: beforeCutoff,
        payload: { ...message.payload, occurred_at: beforeCutoff },
      },
      'history:cutoff',
    );
    const seen = historyEvent(c, 'legacy', historyTime);
    await ingest(http, c, seen, 'history:legacy');
    const admin = http.gateway.auth.database.admin;
    const binding = [c.origin.tenantId, c.origin.accountId];
    await admin.query(
      'UPDATE messaging.inbound_streams SET history_observation=NULL WHERE tenant_id=$1 AND account_id=$2',
      binding,
    );

    await ingest(http, c, seen, 'history:legacy-replay');
    expect((await readHistory(http, c)).history).toEqual(unknownHistory);
    const persisted = await admin.query<{ kind: string; disposition: string }>(
      "SELECT envelope->>'kind' AS kind, disposition->>'disposition' AS disposition FROM messaging.inbound_inbox WHERE tenant_id=$1 AND account_id=$2 ORDER BY kind",
      binding,
    );
    expect(persisted.rows).toEqual([
      { kind: 'history', disposition: 'persisted' },
      { kind: 'ignored_before_cutoff', disposition: 'ignored_before_cutoff' },
    ]);
  }, 30_000);

  it('UI-035 scopes history to the selected account and current D02 authority', async () => {
    const c = await inboundCase(http);
    const foreign = await inboundCase(http);
    await ingest(http, c, historyEvent(c, 'observed', historyTime), 'history:authority');

    const priorCookie = c.scenario.actor.cookie;
    const accountId = c.origin.accountId;
    const admin = http.gateway.auth.database.admin;
    const neighbor = await admin.query<{ id: string }>(
      "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation) VALUES(gen_random_uuid(),$1,'telegram','Sibling fixture',true,false,0,0) RETURNING id",
      [c.origin.tenantId],
    );
    const siblingId = z.uuid().parse(neighbor.rows[0]?.id);
    const sibling = await fetchHealth(http, siblingId, priorCookie);
    expect(sibling.status).toBe(200);
    expect(MessageBoxProviderAccountHealthWithHistoryResponse.parse(sibling.body).history).toEqual(
      unknownHistory,
    );

    const crossTenant = await fetchHealth(http, accountId, foreign.scenario.actor.cookie);
    expect(crossTenant.status).toBe(404);
    expect(MessageBoxApiError.parse(crossTenant.body).error.code).toBe('RESOURCE_UNAVAILABLE');
    expect((await fetchHealth(http, accountId, priorCookie, '?include=logs')).status).toBe(400);

    await admin.query(
      "UPDATE identity.memberships SET role='manager', has_owner_grant=false WHERE tenant_id=$1 AND id=$2",
      [c.origin.tenantId, c.scenario.actor.membershipId],
    );
    const downgraded = await fetchHealth(http, accountId, priorCookie);
    const ungranted = await fetchHealth(http, siblingId, priorCookie);
    expect([downgraded.status, ungranted.status]).toEqual([403, 403]);
    expect(MessageBoxApiError.parse(downgraded.body).error.code).toBe('ACCESS_DENIED');
    expect(MessageBoxApiError.parse(ungranted.body).error.code).toBe('ACCESS_DENIED');
  }, 30_000);
});

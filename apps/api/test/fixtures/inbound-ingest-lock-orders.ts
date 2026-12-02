import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { InboundIngestRepository } from '../../src/modules/messaging/application/inbound-ingest.repository.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import {
  inboundCase,
  counts,
  failedWithoutACK,
  type InboundCase,
} from './inbound-ingest-assertions.js';
async function workerFirst(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository),
    persist = repository.persist.bind(repository);
  let entered: () => void = () => undefined,
    release: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
      entered = resolve;
    }),
    hold = new Promise<void>((resolve) => {
      release = resolve;
    });
  repository.persist = async (...args) => {
    await persist(...args);
    entered();
    await hold;
  };
  f.state.beforeAck = async () => {
    const row = await f.gateway.auth.database.admin.query<{ enabled: boolean }>(
      'SELECT enabled FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      [c.origin.tenantId, c.origin.accountId],
    );
    assert.equal(row.rows[0]?.enabled, true);
  };
  const worker = f.http(c.token);
  await ready;
  try {
    await observeHeldLocks(f, c);
    let disabled = false;
    const lifecycle = f.gateway.disable(c.scenario).then(() => {
      disabled = true;
    });
    await delay(25);
    assert.equal(disabled, false);
    release();
    await worker;
    await lifecycle;
    assert.equal(disabled, true);
    assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  } finally {
    release();
    repository.persist = persist;
    await worker;
  }
  results.push(
    'actual PG observed T10S/T20S owning transaction blocks real ConnectionFacade disable until commit; no unfenced ACK after lifecycle',
  );
}
async function observeHeldLocks(f: InboundHttpFixture, c: InboundCase): Promise<void> {
  const locks = normalizeLocks(
    [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: c.origin.tenantId,
        resourceId: c.origin.tenantId,
        mode: 'shared',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId: c.origin.tenantId,
        resourceId: c.origin.accountId,
        mode: 'shared',
      },
    ],
    c.origin.tenantId,
  );
  for (const key of locks) {
    const actual = await f.gateway.auth.database.admin.query<{ n: number }>(
      "SELECT count(*)::int n FROM pg_locks WHERE locktype='advisory' AND classid=$1::oid AND objid=$2::oid AND mode='ShareLock' AND granted",
      [key.first, key.second >>> 0],
    );
    assert((actual.rows[0]?.n ?? 0) > 0);
  }
}
async function lifecycleFirst(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f);
  await f.gateway.disable(c.scenario);
  const before = f.state.polls;
  await failedWithoutACK(f, c);
  assert.equal(f.state.polls, before);
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'real ConnectionFacade disable wins T10X/T20X first: native renewal/poll/own persistence/ACK denied',
  );
}
export async function inboundLockOrderCases(
  f: InboundHttpFixture,
  results: string[],
): Promise<void> {
  await workerFirst(f, results);
  await lifecycleFirst(f, results);
}

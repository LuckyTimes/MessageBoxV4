import assert from 'node:assert/strict';
import { InboundIngestRepository } from '../../src/modules/messaging/application/inbound-ingest.repository.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import { inboundCase, counts, successful, failedWithoutACK } from './inbound-ingest-assertions.js';
async function concurrent(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository);
  const original = repository.persist.bind(repository);
  let entered: () => void = () => undefined,
    release: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  repository.persist = async (...args) => {
    await original(...args);
    entered();
    await hold;
  };
  const before = f.state.acks,
    worker = f.http(c.token);
  await ready;
  try {
    const second = await f.http(c.token);
    assert(second.status >= 400);
    release();
    const first = await worker;
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal(f.state.acks, before + 1);
  } finally {
    release();
    repository.persist = original;
    await worker;
  }
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'deterministically overlapping real HTTP consumers: held actual PG owning transaction/claim admits exactly one canonical effect and one ACK',
  );
}
async function currentTarget(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f);
  await successful(f, c);
  await f.gateway.auth.database.admin.query(
    'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1',
    [c.origin.tenantId],
  );
  await failedWithoutACK(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'replay target generation changed: fresh real message/descriptor association denies stale Media/readback and ACK',
  );
  const d = await inboundCase(f);
  await successful(f, d);
  await f.gateway.auth.database.admin.query(
    'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1',
    [d.origin.tenantId],
  );
  await failedWithoutACK(f, d);
  results.push(
    'archived current subject/tombstone target denies replay ACK without new Media work',
  );
}
async function freshReadback(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository),
    original = repository.readback.bind(repository);
  repository.readback = async (...args) => {
    const rows = await original(...args);
    f.source.change(f.reference(c.origin.tenantId), { runtimeEpoch: 'changed-at-fresh-readback' });
    return rows;
  };
  try {
    await failedWithoutACK(f, c);
  } finally {
    repository.readback = original;
  }
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'source revoked after actual committed readback: current ACK policy denies while durable commit remains',
  );
}
export async function inboundRaceCases(f: InboundHttpFixture, results: string[]): Promise<void> {
  await concurrent(f, results);
  await currentTarget(f, results);
  await freshReadback(f, results);
}

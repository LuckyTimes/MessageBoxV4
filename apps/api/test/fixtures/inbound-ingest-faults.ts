import { inboundUnknownCommit } from './inbound-ingest-unknown-commit.js';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { InboundIngestRepository } from '../../src/modules/messaging/application/inbound-ingest.repository.js';
import type { InboundHttpFixture } from './inbound-ingest-http.js';
import { inboundCase, counts, successful, failedWithoutACK } from './inbound-ingest-assertions.js';
async function rollback(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository);
  const original = repository.persist.bind(repository);
  repository.persist = async (...args) => {
    await original(...args);
    throw new Error('controlled crash after actual writes before COMMIT');
  };
  try {
    await failedWithoutACK(f, c);
  } finally {
    repository.persist = original;
  }
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'crash after actual inbox/message/Media/checkpoint writes rolls back all content before COMMIT; no ACK',
  );
}
async function revoked(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository);
  const original = repository.persist.bind(repository);
  repository.persist = async (...args) => {
    await original(...args);
    f.source.change(f.reference(c.origin.tenantId), { runtimeEpoch: 'revoked-after-write' });
  };
  try {
    await failedWithoutACK(f, c);
  } finally {
    repository.persist = original;
  }
  assert.deepEqual(await counts(f, c), { inbox: 0, messages: 0, media: 0 });
  results.push(
    'source epoch revoked after awaited actual writes: final027020revalidation rolls back, no ACK',
  );
}
async function readback(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f),
    repository = f.app.get(InboundIngestRepository);
  const original = repository.readback.bind(repository);
  repository.readback = async (...args) => {
    await original(...args);
    throw new Error('controlled crash after COMMIT before ACK');
  };
  const started = Date.now();
  try {
    await failedWithoutACK(f, c);
  } finally {
    repository.readback = original;
  }
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'crash after actual COMMIT/fresh owning readback before ACK preserves exact inbox/message/media/checkpoint',
  );
  await failedWithoutACK(f, c);
  results.push('unexpired durable claim rejects takeover/replay before lease expiry');
  await delay(Math.max(0, 60_100 - (Date.now() - started)));
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  assert.equal(f.state.cursor, c.page.next_cursor);
  results.push(
    'natural durable lease expiry/restart polls exact committed opaque cursor and reconciles event/media dedup without resurrection',
  );
}
async function unknownAck(f: InboundHttpFixture, results: string[]): Promise<void> {
  const c = await inboundCase(f);
  f.state.unknownAck = true;
  const result = await f.http(c.token);
  assert.equal(result.status, 201);
  assert.deepEqual(result.body, { status: 'unknown', events: 1 });
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  f.state.unknownAck = false;
  await successful(f, c);
  assert.deepEqual(await counts(f, c), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'lost native ACK response remains unknown; next poll resumes committed cursor and reconciles without blind network resend',
  );
}
export async function inboundFaultCases(f: InboundHttpFixture, results: string[]): Promise<void> {
  const unknown = await inboundUnknownCommit(f, results);
  await rollback(f, results);
  await revoked(f, results);
  await unknownAck(f, results);
  await readback(f, results);
  f.state.page = unknown.page;
  await successful(f, unknown);
  assert.deepEqual(await counts(f, unknown), { inbox: 1, messages: 1, media: 1 });
  results.push(
    'unknown COMMIT outcome reconciles from exact durable cursor after natural claim expiry without duplicate canonical/Media work',
  );
}

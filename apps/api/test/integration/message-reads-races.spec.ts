import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  openMessageReadsFixture,
  type MessageReadsFixture,
  type ReadCase,
} from '../fixtures/message-reads-fixture.js';
import { witness, ingest, revoke, changedRoute } from '../fixtures/message-reads-race-support.js';
let f: MessageReadsFixture, c: ReadCase;
beforeAll(async () => {
  f = await openMessageReadsFixture();
});
beforeAll(async () => {
  await f.prepare();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginViewer();
});
beforeEach(async () => {
  c = await f.case();
});
afterEach(async () => {
  f.release();
  await f.restoreAccounts();
});
afterAll(async () => {
  await f.close();
});
it('R01 samebatch uses distinct actuallycontending connections and one receipt', async () => {
  await f.arm(c, 'pause-read');
  const from = f.client.events.length,
    first = f.post(c);
  try {
    const held = await f.client.wait('paused', () => true, from),
      second = f.post(c);
    await witness(f, { c, rank: 30, holder: held, from });
    f.client.send({ type: 'release-read' });
    await f.http.ok(await first, [c.message], 0);
    await f.http.ok(await second, [c.message], 0);
    expect(await f.http.effects(c)).toEqual({ receipts: 1, intents: 1, audits: 1 });
  } finally {
    f.release();
  }
});
it('R02 overlapping concurrent batches cannot double count', async () => {
  const x = await f.message(c),
    y = await f.message(c);
  await f.arm(c, 'pause-read');
  const from = f.client.events.length,
    first = f.post(c, f.body(c, [c.message, x]));
  try {
    const held = await f.client.wait('paused', () => true, from),
      second = f.post(c, f.body(c, [x, y]));
    await witness(f, { c, rank: 30, holder: held, from });
    f.client.send({ type: 'release-read' });
    await f.http.ok(await first, [c.message, x], 1);
    await f.http.ok(await second, [x, y], 0);
    expect(await f.http.effects(c)).toEqual({ receipts: 3, intents: 2, audits: 2 });
  } finally {
    f.release();
  }
});
it.each([
  { label: 'R03 read before close', action: 'close' },
  { label: 'R05 read before transfer', action: 'transfer' },
  { label: 'R07 read before takeover', action: 'takeover' },
] as const)('$label keeps only committed exact receipts', async ({ action }) => {
  await f.arm(c, 'pause-read');
  const from = f.client.events.length,
    read = f.post(c);
  try {
    const held = await f.client.wait('paused', () => true, from);
    const write =
      action === 'transfer'
        ? f.transfer(c)
        : f.session(c, action, action === 'takeover' ? f.viewer : f.owner);
    await witness(f, { c, rank: 30, holder: held, from });
    f.client.send({ type: 'release-read' });
    await f.http.ok(await read, [c.message], 0);
    expect((await write).status).toBe(200);
    expect((await f.http.effects(c)).receipts).toBe(1);
  } finally {
    f.release();
  }
});
it.each([
  { label: 'R04 close before read', action: 'close', status: 409, code: 'OWNERSHIP_CHANGED' },
  {
    label: 'R06 transfer before read',
    action: 'transfer',
    status: 404,
    code: 'RESOURCE_UNAVAILABLE',
  },
  { label: 'R08 takeover before read', action: 'takeover', status: 409, code: 'OWNERSHIP_CHANGED' },
] as const)('$label rejects actual queued stale authority', async ({ action, status, code }) => {
  await f.arm(c, action === 'transfer' ? 'pause-transfer' : 'pause-session');
  const from = f.client.events.length;
  const write =
    action === 'transfer'
      ? f.transfer(c)
      : f.session(c, action, action === 'takeover' ? f.viewer : f.owner);
  try {
    const held = await f.client.wait('paused', () => true, from),
      read = f.post(c);
    await witness(f, { c, rank: 30, holder: held, from });
    f.client.send({ type: 'release-read' });
    expect((await write).status).toBe(200);
    await f.http.deny(await read, status, code);
    await f.http.unchanged(c);
  } finally {
    f.release();
  }
});
it('R09 read commits before synthetic ownstorage ingest and newID stays unread', async () => {
  await f.arm(c, 'pause-read');
  const from = f.client.events.length,
    read = f.post(c);
  try {
    const held = await f.client.wait('paused', () => true, from),
      writer = f.hold(c, 'subject');
    await witness(f, { c, rank: 30, holder: held, from });
    f.client.send({ type: 'release-read' });
    await f.http.ok(await read, [c.message], 0);
    const writerHeld = await writer;
    const incoming = await ingest(f, c, writerHeld);
    await f.client.request({ type: 'release-writer' }, 'writer-done');
    await f.http.ok(await f.post(c), [c.message], 1);
    expect(incoming).not.toBe(c.message);
    expect((await f.http.effects(c)).receipts).toBe(1);
  } finally {
    f.release();
  }
});
it('R10 synthetic ownstorage ingest commits before contending exactread', async () => {
  const held = await f.hold(c, 'subject'),
    from = f.client.events.length;
  await ingest(f, c, held);
  const read = f.post(c);
  try {
    await witness(f, { c, rank: 30, holder: held, from });
    await f.client.request({ type: 'release-writer' }, 'writer-done');
    await f.http.ok(await read, [c.message], 1);
    expect((await f.http.effects(c)).receipts).toBe(1);
  } finally {
    f.release();
  }
});
it('R14 irrelevantNULL account remains actually T20 fenced', async () => {
  await f.nullAccount(c);
  const account = f.seedState.route(c.subject, 1).accountId;
  const held = await f.hold(c, 'account', account),
    from = f.client.events.length,
    read = f.post(c);
  try {
    await witness(f, { c, rank: 20, holder: held, from, accountId: account });
    await f.client.request({ type: 'release-writer' }, 'writer-done');
    await f.http.ok(await read, [c.message], 0);
  } finally {
    f.release();
  }
});
it('R15 actual committed discovery replans newly attached account before any receipt', async () => {
  await changedRoute(f, c);
});
describe('R11 read before actual fenced session revoke', () => {
  it('keeps committed receipts and retry loses protected response', async () => {
    await f.arm(c, 'pause-read');
    const from = f.client.events.length,
      read = f.post(c);
    try {
      const held = await f.client.wait('paused', () => true, from),
        writer = f.hold(c, 'authority');
      await witness(f, { c, rank: 10, holder: held, from });
      f.client.send({ type: 'release-read' });
      await f.http.ok(await read, [c.message], 0);
      await writer;
      await revoke(f, c, await writer);
      await f.client.request({ type: 'release-writer' }, 'writer-done');
      const retry = await f.post(c);
      expect(retry.headers.get('cache-control')).toBe('no-store');
      expect(retry.headers.getSetCookie()).toEqual([]);
      await f.http.deny(retry, 403, 'csrf_invalid');
      expect((await f.http.effects(c)).receipts).toBe(1);
    } finally {
      f.release();
    }
  });
});
describe('R12 actual fenced session revoke before read', () => {
  beforeAll(async () => {
    await f.loginOwner();
  });
  it('denies the actually contending old session without receipts', async () => {
    const held = await f.hold(c, 'authority'),
      from = f.client.events.length,
      read = f.post(c);
    try {
      await witness(f, { c, rank: 10, holder: held, from });
      await revoke(f, c, held);
      await f.client.request({ type: 'release-writer' }, 'writer-done');
      await f.http.deny(await read, 401, 'SESSION_UNAVAILABLE');
      await f.http.unchanged(c);
    } finally {
      f.release();
    }
  });
});

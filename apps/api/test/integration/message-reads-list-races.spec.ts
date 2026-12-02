import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { MessageBoxDialogListResponse } from '@app/contracts';
import {
  openMessageReadsFixture,
  type MessageReadsFixture,
  type ReadCase,
} from '../fixtures/message-reads-fixture.js';
import { ReadListFixture } from '../fixtures/message-reads-list.js';
import {
  listFirst,
  tenantWitness,
  mutateHeld,
  writerFirst,
  heldTenant,
} from '../fixtures/message-reads-list-race-support.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
let wide: Awaited<ReturnType<ReadListFixture['wide']>>;
let f: MessageReadsFixture, l: ReadListFixture, c: ReadCase, other: PolicyScenario;
beforeAll(async () => {
  f = await openMessageReadsFixture();
  l = new ReadListFixture(f);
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
beforeAll(async () => {
  other = await f.auth.login(await l.foreign());
  const subject = await f.seedState.subject(other);
  await f.seedState.message(other, subject);
});
beforeAll(async () => {
  wide = await l.wide();
});
beforeEach(async () => {
  c = await l.case();
});
afterEach(async () => {
  f.release();
  await f.restoreAccounts();
});
afterAll(async () => {
  await f.close();
});
it('LR01 listfirst T10X blocks actualmarkread and returns coherent oldcount', async () => {
  const result = await listFirst(l, c, () => f.post(c));
  expect(result.before.items[0]?.unread_count).toBe(1);
  await f.http.ok(result.write, [c.message], 0);
  expect((await l.row(c)).unread_count).toBe(0);
});
it('LR02 markreadfirst T10S blocks list until committed receipt', async () => {
  await f.arm(c, 'pause-read');
  const from = f.client.events.length,
    read = f.post(c);
  const held = await f.client.wait('paused', () => true, from),
    listing = l.get({ q: 'list-' + c.subject.id });
  try {
    await tenantWitness(f, held, from, 'ShareLock');
    f.client.send({ type: 'release-read' });
    await f.http.ok(await read, [c.message], 0);
    const response = await listing;
    expect(response.status).toBe(200);
    expect(MessageBoxDialogListResponse.parse(await response.json()).items[0]?.unread_count).toBe(
      0,
    );
  } finally {
    f.release();
    await Promise.allSettled([read, listing]);
  }
});
it('LR03 listfirst blocks actualheld cutoffwriter then reflects newcutoff', async () => {
  const result = await listFirst(l, c, () => mutateHeld(l, c, 'cutoff'));
  expect(result.before.items[0]?.unread_count).toBe(1);
  expect((await l.row(c)).unread_count).toBe(0);
});
it('LR04 cutoffwriterfirst list sees committed newcutoff', async () => {
  expect((await writerFirst(l, c, 'cutoff')).items[0]?.unread_count).toBe(0);
});
it('LR05 listfirst blocks actualsessionclose then reflects closed responsibility', async () => {
  const result = await listFirst(l, c, () => f.session(c, 'close'));
  expect(result.before.items[0]?.responsibility?.state).toBe('active');
  expect(result.before.items[0]?.unread_count).toBe(1);
  expect(result.write.status).toBe(200);
  expect((await l.row(c)).responsibility).toEqual({ state: 'none' });
  expect((await l.row(c)).unread_count).toBe(0);
});
it('LR06 archivewriterfirst excludes committed archived subject', async () => {
  expect((await writerFirst(l, c, 'archive')).items).toEqual([]);
});
it('LR07 differenttenant progresses while actual list holdsT10X', async () => {
  await f.arm(c, 'pause-list');
  const from = f.client.events.length,
    listing = l.get({ q: 'list-' + c.subject.id });
  const held = await f.client.wait('paused', () => true, from);
  try {
    await heldTenant(f, held, 'ExclusiveLock');
    const response = await l.get({}, other);
    expect(response.status).toBe(200);
    expect(MessageBoxDialogListResponse.parse(await response.json()).items).toHaveLength(1);
    await heldTenant(f, held, 'ExclusiveLock');
  } finally {
    f.release();
    expect((await listing).status).toBe(200);
  }
});
it('LR08 wide130 snapshot has bounded explicitbusy instead of truncated empty success', async () => {
  const held = await f.hold(c, 'authority'),
    from = f.client.events.length;
  const listing = l.get({ q: wide.query });
  try {
    await tenantWitness(f, held, from, 'ExclusiveLock');
    await f.http.deny(await listing, 409, 'TRANSACTION_BUSY');
  } finally {
    await f.client.request({ type: 'release-writer' }, 'writer-done');
  }
  const page = await l.page({ q: wide.query });
  expect(page.items).toHaveLength(1);
  expect(page.items[0]?.unread_count).toBe(130);
  expect(page.items[0]?.conversations).toHaveLength(130);
});

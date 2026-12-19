import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { openHistoryHttpFixture, type HistoryHttpFixture } from '../fixtures/history-http.js';
import { expectedMessage, expectedSession } from '../fixtures/history-datasets.js';
import { historyStamp } from '../fixtures/history-seed.js';
vi.setConfig({ hookTimeout: 30_000, testTimeout: 20_000 });
let f: HistoryHttpFixture;
beforeAll(async () => {
  f = await openHistoryHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('independently limits both streams and walks all 73 messages plus 120 service events older', async () => {
  const s = await f.seed(),
    dataset = await f.datasets.mixed(s);
  const first = await f.page(await f.get(s, dataset.subject.id));
  expect(first.items.filter((item) => item.kind === 'message')).toHaveLength(50);
  expect(first.items.filter((item) => item.kind !== 'message')).toHaveLength(50);
  const pages = await f.walk(s, first, 'older');
  await f.complete(pages, dataset);
  expect(pages.at(-1)?.items.every((item) => item.kind !== 'message')).toBe(true);
});
it('continues through 130 service-only events without any account or cutoff', async () => {
  const s = await f.seed(),
    dataset = await f.datasets.serviceOnly(s);
  const first = await f.page(await f.get(s, dataset.subject.id));
  expect(first.items).toHaveLength(50);
  expect(first.has_more).toBe(true);
  await f.complete(await f.walk(s, first, 'older'), dataset);
});
it('walks a message-only history and permits an empty newer polling page', async () => {
  const s = await f.seed(),
    dataset = await f.datasets.messagesOnly(s);
  const first = await f.page(await f.get(s, dataset.subject.id));
  await f.complete(await f.walk(s, first, 'older'), dataset);
  const empty = await f.page(await f.get(s, dataset.subject.id, f.continuation(first, 'newer')));
  expect(empty.items).toEqual([]);
  expect(empty.has_more).toBe(false);
  expect(empty.newer_cursor).toEqual(expect.any(String));
});
it('walks more than 50 newly committed messages and service events with a genuine newer cursor', async () => {
  const s = await f.seed(),
    dataset = await f.datasets.mixed(s);
  const first = await f.page(await f.get(s, dataset.subject.id));
  const services = await f.datasets.addSessions(s, dataset.subject, 31, 500);
  const messages = await f.datasets.addMessages(s, dataset.subject, 61, 500);
  const next = await f.page(await f.get(s, dataset.subject.id, f.continuation(first, 'newer')));
  await f.complete(await f.walk(s, next, 'newer'), {
    subject: dataset.subject,
    facts: [...services, ...messages],
  });
});
it.each(['telegram', 'whatsapp', 'max'] as const)(
  'filters actual matching messages while retaining direct session facts for %s',
  async (messenger) => {
    const s = await f.seed(),
      dataset = await f.datasets.filtered(s, messenger);
    const subject = dataset.subject,
      facts = dataset.facts;
    const page = await f.page(await f.get(s, subject.id, 'messenger=' + messenger));
    expect(page.items).toHaveLength(3);
    await f.oracle(page.items, facts);
    expect(
      page.items.filter((item) => item.kind === 'message').map((item) => item.account.messenger),
    ).toEqual([messenger]);
  },
);
it('uses six microseconds plus session phase and ID for equal-time ordering', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  const session = await f.seedState.session(s, subject);
  const message = await f.seedState.message(s, subject, { sessionId: session });
  const sessionless = await f.seedState.message(s, subject);
  const facts = [
    ...expectedSession(session, historyStamp, historyStamp),
    expectedMessage(sessionless, historyStamp),
    { ...expectedMessage(message, historyStamp), sessionTime: historyStamp, sessionKey: session },
  ];
  const page = await f.page(await f.get(s, subject.id));
  expect(page.items).toHaveLength(4);
  await f.oracle(page.items, facts);
});

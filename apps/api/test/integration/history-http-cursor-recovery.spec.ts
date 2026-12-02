import { afterAll, beforeAll, expect, it } from 'vitest';
import { openHistoryHttpFixture, type HistoryHttpFixture } from '../fixtures/history-http.js';
import { HistoryAccessFixtures } from '../fixtures/history-access-fixtures.js';
import type { HistoryContextChange } from '../fixtures/history-context-writer.js';
let f: HistoryHttpFixture;
let a: HistoryAccessFixtures;
beforeAll(async () => {
  f = await openHistoryHttpFixture();
  a = new HistoryAccessFixtures(f);
});
afterAll(async () => {
  await f.close();
});

const mutations: readonly Readonly<{
  label: string;
  change: HistoryContextChange;
  status: number;
  code: string;
}>[] = [
  { label: 'account generation', change: 'accountGeneration', status: 409, code: 'CURSOR_EXPIRED' },
  { label: 'effective cutoff', change: 'cutoff', status: 409, code: 'CURSOR_EXPIRED' },
  { label: 'local session revoke', change: 'revoke', status: 401, code: 'SESSION_UNAVAILABLE' },
  {
    label: 'membership disable',
    change: 'disableMember',
    status: 401,
    code: 'SESSION_UNAVAILABLE',
  },
  {
    label: 'workspace disable',
    change: 'disableWorkspace',
    status: 404,
    code: 'RESOURCE_UNAVAILABLE',
  },
  {
    label: 'current resource denial precedes stale cursor',
    change: 'deny',
    status: 404,
    code: 'RESOURCE_UNAVAILABLE',
  },
];
it.each(mutations)('$label', async ({ change, status, code }) => {
  const c = await a.cursor();
  await a.writer.change(c.s, c.subject, change);
  await f.error(await f.get(c.s, c.subject.id, c.query), status, code);
});
it('messenger filter', async () => {
  const c = await a.cursor();
  await f.error(
    await f.get(c.s, c.subject.id, c.query + '&messenger=telegram'),
    409,
    'CURSOR_EXPIRED',
  );
});
it('include_calls mode', async () => {
  const c = await a.cursor();
  expect(c.query).not.toContain('include_calls');
  await f.error(
    await f.get(c.s, c.subject.id, c.query + '&include_calls=1'),
    409,
    'CURSOR_EXPIRED',
  );
});

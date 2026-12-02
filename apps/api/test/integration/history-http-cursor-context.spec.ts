import { afterAll, beforeAll, it } from 'vitest';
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

it('other tenant', async () => {
  const c = await a.cursor(),
    other = await a.basic();
  await f.error(await f.get(other.s, other.subject.id, c.query), 409, 'CURSOR_EXPIRED');
});
it('other user', async () => {
  const c = await a.cursor();
  const other = await f.otherPrincipal(c.s);
  await f.error(await f.get(other, c.subject.id, c.query), 409, 'CURSOR_EXPIRED');
});
it('other subject', async () => {
  const c = await a.cursor(),
    subject = await f.seedState.subject(c.s);
  await f.error(await f.get(c.s, subject.id, c.query), 409, 'CURSOR_EXPIRED');
});
const mutations: readonly Readonly<{
  label: string;
  change: HistoryContextChange;
  status: number;
  code: string;
}>[] = [
  { label: 'role change', change: 'role', status: 409, code: 'CURSOR_EXPIRED' },
  { label: 'access revision', change: 'access', status: 409, code: 'CURSOR_EXPIRED' },
  {
    label: 'workspace lifecycle revision',
    change: 'lifecycle',
    status: 409,
    code: 'CURSOR_EXPIRED',
  },
  { label: 'membership revision', change: 'membership', status: 401, code: 'SESSION_UNAVAILABLE' },
  { label: 'credential revision', change: 'credential', status: 401, code: 'SESSION_UNAVAILABLE' },
  {
    label: 'authentication revision',
    change: 'authentication',
    status: 401,
    code: 'SESSION_UNAVAILABLE',
  },
  { label: 'subject version', change: 'version', status: 409, code: 'CURSOR_EXPIRED' },
  { label: 'dialog generation', change: 'generation', status: 409, code: 'CURSOR_EXPIRED' },
  { label: 'Access config version', change: 'policy', status: 409, code: 'CURSOR_EXPIRED' },
  {
    label: 'subject assignment version',
    change: 'assignment',
    status: 409,
    code: 'CURSOR_EXPIRED',
  },
  { label: 'account provider', change: 'provider', status: 409, code: 'CURSOR_EXPIRED' },
  { label: 'account config version', change: 'config', status: 409, code: 'CURSOR_EXPIRED' },
];
it.each(mutations)('$label', async ({ change, status, code }) => {
  const c = await a.cursor();
  await a.writer.change(c.s, c.subject, change);
  await f.error(await f.get(c.s, c.subject.id, c.query), status, code);
});

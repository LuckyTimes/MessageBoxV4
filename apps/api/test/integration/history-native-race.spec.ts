import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openHistoryNativeFixture,
  type HistoryNativeFixture,
  type NativeCase,
} from '../fixtures/history-native-fixture.js';
import { HistoryNativeBarriers } from '../fixtures/history-native-barriers.js';
let f: HistoryNativeFixture;
let b: HistoryNativeBarriers;
beforeAll(async () => {
  f = await openHistoryNativeFixture();
  b = new HistoryNativeBarriers(f);
});
afterAll(async () => {
  await f.close();
});
function release(): void {
  f.client.send({ type: 'release-read' });
  f.client.send({ type: 'release-writer' });
}
async function arm(c: NativeCase, mode: 'pause' | 'pause-after'): Promise<void> {
  await f.client.request(
    { type: 'arm', mode, tenantId: c.s.tenantId, subjectId: c.subject.id },
    'armed',
  );
}
it('R1 actual shared read fence precedes blocked exclusive revoke', async () => {
  const c = await f.seed();
  await arm(c, 'pause');
  const index = f.client.events.length,
    read = f.get(c);
  try {
    const paused = await f.client.wait('paused', () => true, index);
    const from = f.client.events.length,
      held = b.hold(c, 'authority');
    await b.witness(c, 10, paused, from);
    f.client.send({ type: 'release-read' });
    const page = await f.page(await read);
    expect(page.items.map((item) => item.id)).toEqual([c.message]);
    await held;
    await b.mutate(c, 'revoke');
    await b.releaseWriter();
    await f.error(await f.get(c, f.continuation(page)), 401, 'SESSION_UNAVAILABLE');
  } finally {
    release();
  }
});
it('R2 committed revoke wins before an actually contending read', async () => {
  const c = await f.seed(),
    held = await b.hold(c, 'authority');
  const index = f.client.events.length,
    read = f.get(c);
  try {
    await b.witness(c, 10, held, index);
    await b.mutate(c, 'revoke');
    await b.releaseWriter();
    await f.error(await read, 401, 'SESSION_UNAVAILABLE');
  } finally {
    release();
  }
});
it.each([
  { mode: 'assignment', status: 404, code: 'RESOURCE_UNAVAILABLE', label: 'R3 assignment' },
  { mode: 'generation', status: 409, code: 'CURSOR_EXPIRED', label: 'R4 generation' },
] as const)(
  '$label fence defeats a queued old-context read at actual rank30',
  async ({ mode, status, code }) => {
    const c = await f.seed(),
      first = await f.page(await f.get(c));
    const held = await b.hold(c, 'subject'),
      index = f.client.events.length;
    const read = f.get(c, f.continuation(first));
    try {
      await b.witness(c, 30, held, index);
      await b.mutate(c, mode);
      await b.releaseWriter();
      await f.error(await read, status, code);
    } finally {
      release();
    }
  },
);

import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openHistoryNativeFixture,
  type HistoryNativeFixture,
  type NativeCase,
} from '../fixtures/history-native-fixture.js';
import { HistoryNativeBarriers } from '../fixtures/history-native-barriers.js';
import { expectedMessage, expectedSession } from '../fixtures/history-datasets.js';
import { historyStamp } from '../fixtures/history-seed.js';
let f: HistoryNativeFixture;
let b: HistoryNativeBarriers;
let c: NativeCase;
let session: string;
beforeAll(async () => {
  f = await openHistoryNativeFixture();
  b = new HistoryNativeBarriers(f);
  c = await f.seed();
  session = await f.seedState.session(c.s, c.subject, { endedAt: null });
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
it('R5 refresh preserves old facts and adds concurrent message and session finish exactly once', async () => {
  await arm(c, 'pause-after');
  const index = f.client.events.length,
    read = f.get(c);
  try {
    const paused = await f.client.wait('paused', () => true, index);
    const from = f.client.events.length,
      held = b.hold(c, 'subject');
    await b.witness(c, 30, paused, from);
    f.client.send({ type: 'release-read' });
    const first = await f.page(await read);
    await held;
    const after = '2026-11-09T12:00:01.123456+00:00';
    const message = await f.seedState.message(c.s, c.subject, { occurredAt: after });
    const updated = await f.access.database.admin.query(
      'UPDATE messaging.responsibilities SET ended_at=$3::timestamptz,ended_by_user_id=$4,close_reason=$5 WHERE tenant_id=$1 AND id=$2 AND ended_at IS NULL',
      [c.s.tenantId, session, after, c.s.actorId, 'closed'],
    );
    expect(updated.rowCount).toBe(1);
    await b.releaseWriter();
    const next = await f.page(await f.get(c, f.continuation(first)));
    const union = [...first.items, ...next.items];
    expect(new Set(union.map((item) => item.id)).size).toBe(union.length);
    const expected = await f.datasets.oracle([
      expectedMessage(c.message, historyStamp),
      expectedMessage(message, after),
      ...expectedSession(session, historyStamp, after),
    ]);
    expect(
      union.map(({ id, kind, order_key: orderKey }) => ({ id, kind, order_key: orderKey })),
    ).toEqual(expected);
    expect((await f.page(await f.get(c))).items).toEqual(union);
  } finally {
    release();
  }
});

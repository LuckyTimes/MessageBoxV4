import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openHistoryNativeFixture,
  type HistoryNativeFixture,
} from '../fixtures/history-native-fixture.js';
let f: HistoryNativeFixture;
beforeAll(async () => {
  f = await openHistoryNativeFixture();
});
afterAll(async () => {
  await f.close();
});
it.each(['fault-message', 'fault-context'] as const)(
  '%s exposes only safe error after actual native PG22012',
  async (mode) => {
    const c = await f.seed(),
      before = await f.state.fingerprint(c.s.tenantId);
    await f.client.request(
      { type: 'arm', tenantId: c.s.tenantId, subjectId: c.subject.id, mode },
      'armed',
    );
    const index = f.client.events.length;
    await f.error(await f.get(c), 500, 'INTERNAL_ERROR');
    const fault = await f.client.wait('fault', () => true, index);
    expect(fault.code).toBe('22012');
    expect(await f.state.fingerprint(c.s.tenantId)).toBe(before);
    expect((await f.page(await f.get(c))).items.map((item) => item.id)).toEqual([c.message]);
  },
);
it.each([
  { mode: 'forged', code: 'ACCESS_DENIED' },
  { mode: 'cross', code: 'ACCESS_DENIED' },
  { mode: 'closed', code: 'DEPENDENCY_UNAVAILABLE' },
] as const)(
  'rejects actual executeInScope $mode without invented authority',
  async ({ mode, code }) => {
    const c = await f.seed(),
      before = await f.state.fingerprint(c.s.tenantId);
    const result = await f.client.request({ type: 'probe', ...f.identity(c), mode }, 'scope');
    expect(result.mode).toBe(mode);
    expect(result.code).toBe(code);
    expect(await f.state.fingerprint(c.s.tenantId)).toBe(before);
    expect((await f.page(await f.get(c))).items.map((item) => item.id)).toEqual([c.message]);
  },
);

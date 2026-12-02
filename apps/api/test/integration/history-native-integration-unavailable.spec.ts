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
it('fails closed when the actual integration producer is unavailable', async () => {
  const c = await f.seed(),
    before = await f.state.fingerprint(c.s.tenantId);
  const result = await f.client.request(
    { type: 'probe', ...f.identity(c), mode: 'integration' },
    'scope',
  );
  expect(result.mode).toBe('integration');
  expect(result.code).toBe('DEPENDENCY_UNAVAILABLE');
  expect(await f.state.fingerprint(c.s.tenantId)).toBe(before);
  expect((await f.page(await f.get(c))).items.map((item) => item.id)).toEqual([c.message]);
});

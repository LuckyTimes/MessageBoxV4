import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('rolls back all binding effects after native SQL at session-binding-media', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  await f.seedState.message(s, source, { attachment: true });
  const before = await f.state.snapshot(s.tenantId);
  await f.http.arm({ ...s, targetId: source.id }, 'session-binding-media');
  await f.error(await f.post(s, source, f.payload(source, null)), 503, 'DEPENDENCY_UNAVAILABLE');
  expect(f.http.events).toContainEqual(
    expect.objectContaining({
      type: 'staged',
      stage: 'actual-037-media-relocation',
      count: 1,
    }),
  );
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});

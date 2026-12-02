import { beforeEach, afterEach, expect, it } from 'vitest';
import { openGroupDeleteFixture, type GroupDeleteFixture } from '../fixtures/group-delete.js';
let f: GroupDeleteFixture;
beforeEach(async () => {
  f = await openGroupDeleteFixture();
});
afterEach(async () => {
  await f.close();
});
it.each(['delete-sql', 'audit-fatal'] as const)(
  'rolls back actual deleted row and catalog intent after %s SQL fault',
  async (mode) => {
    const s = await f.base.seed(),
      id = await f.state.free(s),
      before = await f.state.snapshot(s);
    await f.base.http.arm(s, mode);
    const pending = f.remove(s, id);
    try {
      expect(await f.base.http.marker('staged')).toMatchObject({ stage: mode });
      expect([500, 503]).toContain((await pending).status);
      expect(await f.state.snapshot(s)).toEqual(before);
      await f.base.http.marker('finished');
      expect(f.base.http.events.filter((e) => e.type === 'finished').map((e) => e.closed)).toEqual([
        true,
      ]);
    } finally {
      await Promise.allSettled([pending]);
    }
  },
);

it('rolls back a staged actual deletion when original CSRF rotates at final session await', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s),
    before = await f.state.snapshot(s);
  await f.base.http.arm(s, 'delete-final-csrf');
  const pending = f.remove(s, id);
  try {
    expect(await f.base.http.marker('staged')).toMatchObject({ stage: 'delete-business-audit' });
    await f.base.http.marker('consumer');
    await f.base.http.marker('paused');
    await f.base.state.csrf(s);
    await f.base.http.release();
    expect((await pending).status).toBe(403);
    expect(await f.state.snapshot(s)).toEqual(before);
    await f.base.state.csrf(s, true);
    expect((await f.remove(s, id)).status).toBe(204);
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});

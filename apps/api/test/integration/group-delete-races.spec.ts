import { beforeEach, afterEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openGroupDeleteFixture, type GroupDeleteFixture } from '../fixtures/group-delete.js';
let f: GroupDeleteFixture;
beforeEach(async () => {
  f = await openGroupDeleteFixture();
});
afterEach(async () => {
  await f.close();
});
it('blocks a concurrent real account assignment after the deletion reference check', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s),
    account = f.base.account(s);
  await f.base.http.arm(s, 'delete-references');
  const pending = f.remove(s, id);
  const input = {
    method: 'PUT' as const,
    body: { expectedAccessConfigVersion: 1, groupIds: [id] },
  };
  try {
    await f.base.http.marker('paused');
    expect((await f.base.http.accountGroups(s, account, input)).status).toBe(409);
    await f.base.http.release();
    expect((await pending).status).toBe(204);
    expect((await f.base.http.accountGroups(s, account, input)).status).toBe(404);
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});
it('blocks deletion after a real account assignment wins and keeps its reference', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s),
    account = f.base.account(s);
  await f.base.http.arm(s, 'account-race');
  const pending = f.base.http.accountGroups(s, account, {
    method: 'PUT',
    body: { expectedAccessConfigVersion: 1, groupIds: [id] },
  });
  try {
    await f.base.http.marker('paused');
    expect((await f.remove(s, id)).status).toBe(409);
    await f.base.http.release();
    expect((await pending).status).toBe(200);
    const r = await f.remove(s, id);
    expect(r.status).toBe(409);
    expect(MessageBoxApiError.parse(await r.json()).error.code).toBe('ASSIGNMENT_CONFLICT');
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});

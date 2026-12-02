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
it('holds tenantX after all reference checks and forbids a concurrent real reference', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s);
  await f.base.http.arm(s, 'delete-references');
  const pending = f.remove(s, id);
  try {
    expect(await f.base.http.marker('staged')).toMatchObject({ stage: 'delete-reference-check' });
    await f.base.http.marker('paused');
    expect((await f.contact(s, id)).status).toBe(409);
    await f.base.http.release();
    expect((await pending).status).toBe(204);
    expect((await f.contact(s, id)).status).toBe(403);
    const rows = await f.base.access.database.admin.query(
      'SELECT id FROM messaging.subjects WHERE tenant_id=$1 AND current_group_id=$2',
      [s.tenantId, id],
    );
    expect(rows.rowCount).toBe(0);
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});
it('allows a genuine reference creator holding tenantS to finish and then blocks deletion', async () => {
  const s = await f.base.seed(),
    id = await f.state.free(s);
  await f.base.http.arm(s, 'delete-new-reference');
  const pending = f.contact(s, id);
  try {
    expect(await f.base.http.marker('staged')).toMatchObject({ stage: 'reference-created' });
    await f.base.http.marker('paused');
    expect((await f.remove(s, id)).status).toBe(409);
    await f.base.http.release();
    expect((await pending).status).toBe(201);
    const r = await f.remove(s, id);
    expect(r.status).toBe(409);
    expect(MessageBoxApiError.parse(await r.json()).error.code).toBe('ASSIGNMENT_CONFLICT');
    const rows = await f.base.access.database.admin.query(
      'SELECT id FROM messaging.subjects WHERE tenant_id=$1 AND current_group_id=$2',
      [s.tenantId, id],
    );
    expect(rows.rowCount).toBe(1);
  } finally {
    await f.base.http.release();
    await Promise.allSettled([pending]);
  }
});

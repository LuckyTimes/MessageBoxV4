import { afterEach, beforeEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openUserGroupPolicyFixture,
  paired,
  type UserGroupPolicyFixture,
} from '../fixtures/user-group-policy.js';

let fixture: UserGroupPolicyFixture;
beforeEach(async () => {
  fixture = await openUserGroupPolicyFixture();
});
afterEach(async () => {
  await fixture.close();
});

it('fails closed when an existing membership loses its own Access policy without inventing an empty read', async () => {
  const s = await fixture.seed();
  const page = await fixture.page(s);
  const groups = await fixture.access.database.admin.query(
    'DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.targetId],
  );
  expect(groups.rowCount).toBe(1);
  const removed = await fixture.access.database.admin.query(
    'DELETE FROM access.user_send_policies WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.targetId],
  );
  expect(removed.rowCount).toBe(1);
  const member = await fixture.access.database.admin.query<{ version: string }>(
    'SELECT config_version::text AS version FROM identity.memberships WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.targetId],
  );
  expect(member.rows).toEqual([{ version: page.identityConfigVersion }]);
  const before = await fixture.state.withoutPolicyState(s);
  const reading = await fixture.http.get(s);
  const writing = await fixture.http.put(s, 'groups', { ...paired(page), groupIds: [] });
  expect([reading.status, writing.status]).toEqual([403, 403]);
  expect(MessageBoxApiError.parse(await reading.json()).error.code).toBe('ACCESS_DENIED');
  expect(MessageBoxApiError.parse(await writing.json()).error.code).toBe('ACCESS_DENIED');
  expect(await fixture.state.withoutPolicyState(s)).toEqual(before);
});

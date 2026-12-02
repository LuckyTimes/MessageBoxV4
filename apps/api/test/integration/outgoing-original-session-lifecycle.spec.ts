import { expect, it } from 'vitest';
import { z } from 'zod';
import { originSuite, originRow, recover } from '../fixtures/outgoing-origin-fixture.js';
import { arm, witness } from '../fixtures/outgoing-native-race-support.js';

const current = originSuite();
const revisions = [
  {
    name: 'credential',
    change:
      'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE tenant_id=$1 AND user_id=$2',
    restore:
      'UPDATE identity.password_credentials SET credential_revision=credential_revision-1 WHERE tenant_id=$1 AND user_id=$2',
  },
  {
    name: 'auth',
    change:
      'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE tenant_id=$1 AND user_id=$2',
    restore:
      'UPDATE identity.memberships SET auth_revision=auth_revision-1 WHERE tenant_id=$1 AND user_id=$2',
  },
  {
    name: 'membership',
    change:
      'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE tenant_id=$1 AND user_id=$2',
    restore:
      'UPDATE identity.memberships SET membership_revision=membership_revision-1 WHERE tenant_id=$1 AND user_id=$2',
  },
  {
    name: 'user disabled',
    change: 'UPDATE identity.users SET enabled=false WHERE tenant_id=$1 AND id=$2',
    restore: 'UPDATE identity.users SET enabled=true WHERE tenant_id=$1 AND id=$2',
  },
  {
    name: 'membership disabled',
    change: 'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND user_id=$2',
    restore: 'UPDATE identity.memberships SET enabled=true WHERE tenant_id=$1 AND user_id=$2',
  },
  {
    name: 'session revision',
    change:
      'UPDATE identity.local_auth_sessions SET row_version=row_version+1 WHERE tenant_id=$1 AND id=$3 AND user_id=$2',
    restore:
      'UPDATE identity.local_auth_sessions SET row_version=row_version-1 WHERE tenant_id=$1 AND id=$3 AND user_id=$2',
  },
  {
    name: 'session revoked',
    change:
      'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp() WHERE tenant_id=$1 AND id=$3 AND user_id=$2',
    restore:
      'UPDATE identity.local_auth_sessions SET revoked_at=NULL WHERE tenant_id=$1 AND id=$3 AND user_id=$2',
  },
] as const;
it.each(revisions)(
  'LIFECYCLE-001 current $name invalidates captured origin and denies new enqueue',
  async (row) => {
    const c = current();
    await c.accepted(await c.send());
    await c.baseline();
    const reference: unknown = JSON.parse(
      z.string().parse((await originRow(c)).original_session_reference),
    );
    const values = row.change.includes('$3')
      ? [c.actor.tenantId, c.actor.actorId, c.actor.sessionId]
      : [c.actor.tenantId, c.actor.actorId];
    c.restores.push(() => c.f.state.admin.query(row.restore, values));
    await c.f.state.admin.query(row.change, values);
    expect(await recover(c, reference)).toEqual({ allowed: false });
    const response = await c.send({ ...c.request, idempotency_key: crypto.randomUUID() });
    if (row.name === 'session revision') {
      expect(response.status).toBe(202);
      await c.added();
    } else {
      expect([401, 403]).toContain(response.status);
      await c.unchanged();
    }
  },
);
it('LIFECYCLE-002 fixed original database expiry never renews during recovery', async () => {
  const c = current();
  const session: unknown = (
    await c.f.state.admin.query(
      'SELECT expires_at::text AS expires FROM identity.local_auth_sessions WHERE id=$1',
      [c.actor.sessionId],
    )
  ).rows[0];
  const old = z.object({ expires: z.string() }).parse(session).expires;
  c.restores.push(() =>
    c.f.state.admin.query('UPDATE identity.local_auth_sessions SET expires_at=$2 WHERE id=$1', [
      c.actor.sessionId,
      old,
    ]),
  );
  await c.f.state.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '5 seconds' WHERE id=$1",
    [c.actor.sessionId],
  );
  await c.accepted(await c.send());
  const reference: unknown = JSON.parse(
    z.string().parse((await originRow(c)).original_session_reference),
  );
  expect((await recover(c, reference)).allowed).toBe(true);
  await c.f.state.admin.query(
    'SELECT pg_sleep(GREATEST(0,extract(epoch FROM (expires_at-clock_timestamp())))+0.01) FROM identity.local_auth_sessions WHERE id=$1',
    [c.actor.sessionId],
  );
  expect(await recover(c, reference)).toEqual({ allowed: false });
}, 10000);
it('LIFECYCLE-003 expiry after actual origin/outbox staging aborts before COMMIT', async () => {
  const c = current();
  const old = z
    .object({ expires: z.string() })
    .parse(
      (
        await c.f.state.admin.query(
          'SELECT expires_at::text AS expires FROM identity.local_auth_sessions WHERE id=$1',
          [c.actor.sessionId],
        )
      ).rows[0],
    ).expires;
  c.restores.push(() =>
    c.f.state.admin.query('UPDATE identity.local_auth_sessions SET expires_at=$2 WHERE id=$1', [
      c.actor.sessionId,
      old,
    ]),
  );
  await c.f.state.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '5 seconds' WHERE id=$1",
    [c.actor.sessionId],
  );
  const offset = await arm(c, 'send', 'outbox');
  const pending = c.send();
  await c.f.client.wait('paused', offset);
  await c.f.state.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()-interval '1 millisecond' WHERE id=$1",
    [c.actor.sessionId],
  );
  await c.f.client.control({ type: 'release' });
  expect((await pending).status).toBe(401);
  await c.unchanged();
  expect(
    c.f.client.events
      .slice(offset)
      .filter((x) => x.type === 'commit' && x.operationId?.startsWith('outgoing:')),
  ).toEqual([]);
});
it('LIFECYCLE-004 genuine logout waits behind captured enqueue T10 then blocks recovered origin', async () => {
  const c = current();
  const offset = await arm(c, 'send', 'outbox');
  const pending = c.send(),
    holder = await c.f.client.wait('paused', offset);
  const logout = c.track(c.f.client.post(c.actor, 'auth/logout', {}));
  await witness(c, holder, offset);
  await c.f.client.control({ type: 'release' });
  await c.accepted(await pending);
  expect((await logout).status).toBe(200);
  const reference: unknown = JSON.parse(
    z.string().parse((await originRow(c)).original_session_reference),
  );
  expect(await recover(c, reference)).toEqual({ allowed: false });
  // Last case revokes only the suite's own synthetic sender.
});

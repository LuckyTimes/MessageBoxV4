import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { barrier } from '../fixtures/local-auth-acceptance.js';
import {
  fixture,
  origin,
  initialize,
  cleanup,
  setup,
  verify,
  logout,
  second,
  capture,
} from '../fixtures/local-original-session.js';
beforeAll(initialize);
afterAll(cleanup);

it.each([
  [
    'session row version',
    'UPDATE identity.local_auth_sessions SET row_version=row_version+1 WHERE id=$1',
  ],
  [
    'expiry',
    "UPDATE identity.local_auth_sessions SET created_at=clock_timestamp()-interval '2 seconds',expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
  ],
  [
    'revocation',
    'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp() WHERE id=$1',
  ],
  [
    'session auth revision',
    'UPDATE identity.local_auth_sessions SET auth_revision=auth_revision+1 WHERE id=$1',
  ],
  [
    'session credential revision',
    'UPDATE identity.local_auth_sessions SET credential_revision=credential_revision+1 WHERE id=$1',
  ],
  [
    'session membership revision',
    'UPDATE identity.local_auth_sessions SET membership_revision=membership_revision+1 WHERE id=$1',
  ],
])('fails closed after %s changes without rebasing the reference', async (_name, statement) => {
  const { driver, s, reference } = await setup();
  await fixture.terminal.seed.database.admin.query(statement, [s.sessionId]);
  await expect(verify(driver, reference)).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});
it.each([
  ['user disable', 'UPDATE identity.users SET enabled=false WHERE id=$1'],
  [
    'credential change',
    'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE user_id=$1',
  ],
  ['membership disable', 'UPDATE identity.memberships SET enabled=false WHERE user_id=$1'],
  [
    'auth revision',
    'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE user_id=$1',
  ],
  [
    'membership revision',
    'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE user_id=$1',
  ],
])(
  'checks current %s through Identity even in a live previously admitted scope',
  async (_name, statement) => {
    const { s, reference } = await setup(),
      proof = origin.recover(reference);
    await expect(
      fixture.terminal.run(s, 'shared', async (scope) => {
        await fixture.terminal.seed.database.admin.query(statement, [s.actorId]);
        await origin.revalidate(scope, proof);
      }),
    ).rejects.toThrow();
  },
);
it('checks active workspace on every revalidation', async () => {
  const { s, reference } = await setup(),
    proof = origin.recover(reference);
  await expect(
    fixture.terminal.run(s, 'shared', async (scope) => {
      await fixture.terminal.seed.database.admin.query(
        "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
        [s.tenantId],
      );
      await origin.revalidate(scope, proof);
    }),
  ).rejects.toThrow();
});
it('rolls back enqueue-side work when final origin validation sees expiry during work', async () => {
  const { s, driver, reference } = await setup(),
    proof = origin.recover(reference);
  const c = fixture.terminal.core;
  await expect(
    fixture.terminal.run(driver, 'shared', async (scope) => {
      await origin.revalidate(scope, proof);
      await c.database
        .resolve(scope, { tenantId: s.tenantId, actorId: s.actorId })
        .execute(sql`UPDATE identity.users SET name='must rollback' WHERE id=${s.targetId}::uuid`);
      const staged = await c.identity.findMembership(scope, { userId: s.targetId });
      expect(staged?.name).toBe('must rollback');
      await fixture.terminal.seed.database.admin.query(
        "UPDATE identity.local_auth_sessions SET created_at=clock_timestamp()-interval '2 seconds',expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
        [s.sessionId],
      );
      await origin.revalidate(scope, proof);
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
  const rows = await fixture.terminal.seed.database.admin.query<{ name: string }>(
    'SELECT name FROM identity.users WHERE id=$1',
    [s.targetId],
  );
  expect(rows.rows[0]?.name).not.toBe('must rollback');
});
it('orders current origin admission before queued actual logout then rejects the original reference', async () => {
  const { s, driver, reference } = await setup(),
    proof = origin.recover(reference);
  const entered = barrier(),
    release = barrier();
  let blocker = 0;
  const work = fixture.terminal.run(driver, 'shared', async (scope) => {
    await origin.revalidate(scope, proof);
    blocker = await fixture.backend(scope, s);
    entered.release();
    await release.ready;
    await origin.revalidate(scope, proof);
  });
  await entered.ready;
  const loggingOut = logout(s);
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    release.release();
  }
  await work;
  await loggingOut;
  await expect(verify(driver, reference)).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});
it('orders actual logout before a queued origin revalidation', async () => {
  const { s, driver, reference } = await setup();
  const entered = barrier(),
    release = barrier();
  const reader = fixture.terminal.core.reader;
  const revoke = reader.revokePredecessor.bind(reader);
  let blocker = 0;
  const spy = vi.spyOn(reader, 'revokePredecessor').mockImplementationOnce(async (...args) => {
    await revoke(...args);
    blocker = await fixture.backend(args[0], s);
    entered.release();
    await release.ready;
  });
  const loggingOut = logout(s);
  await entered.ready;
  const pending = verify(driver, reference);
  const rejected = expect(pending).rejects.toThrow();
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    release.release();
  }
  await loggingOut;
  await rejected;
  spy.mockRestore();
});

it('expires at the original database deadline without changing or renewing persisted reference fields', async () => {
  const s = await fixture.terminal.scenario();
  const driver = await second(s);
  await fixture.terminal.seed.database.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '1 second' WHERE id=$1",
    [s.sessionId],
  );
  const reference = await capture(s),
    proof = origin.recover(reference);
  await verify(driver, reference);
  await fixture.terminal.seed.database.admin.query('SELECT pg_sleep(1.05)');
  await expect(
    fixture.terminal.run(driver, 'shared', (scope) => origin.revalidate(scope, proof)),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});

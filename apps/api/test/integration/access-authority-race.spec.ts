import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';

let fixture: AccessFixture;
beforeAll(async () => {
  fixture = await openAccessFixture();
});
afterAll(async () => {
  await fixture.close();
});

function gate() {
  let release: () => void = () => {
    throw new Error('Gate not initialized');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
async function waitForWaiter(blocker: number): Promise<void> {
  let previous: string | undefined;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const result = await fixture.database.admin.query<{ attempted: string }>(
      "SELECT query_start::text AS attempted FROM pg_stat_activity WHERE application_name=$2 AND pid<>$1 AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
      [blocker, fixture.applicationName],
    );
    const attempted = result.rows[0]?.attempted;
    if (attempted !== undefined && previous !== undefined && attempted !== previous) return;
    if (attempted !== undefined) previous = attempted;
    await fixture.database.admin.query('SELECT pg_sleep(0.01)');
  }
  throw new Error('Expected repeated actual advisory-lock attempts under held database lock');
}
async function seed() {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  const groupId = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
    [groupId, scenario.tenantId, 'Race'],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), scenario.tenantId, scenario.actorId, groupId],
  );
  return { scenario, groupId };
}
async function currentGroups(scenario: AccessScenario) {
  return fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const plan = await fixture.services.read.create(scope, context);
    return (await fixture.services.read.revalidate(scope, plan)).userGroupIds;
  });
}
it('linearizes read before exclusive grant revocation and denies the grant on the next read', async () => {
  const { scenario, groupId } = await seed();
  const entered = gate();
  const release = gate();
  const events: string[] = [];
  let blocker = 0;
  const read = fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const plan = await fixture.services.read.create(scope, context);
    const connection = fixture.services.database.resolve(
      scope,
      fixture.services.authentication.resolve(proof),
    );
    const pid = (await connection.execute(sql`SELECT pg_backend_pid() AS pid`)).rows[0]?.['pid'];
    if (typeof pid !== 'number') throw new Error('Missing backend identity');
    blocker = pid;
    entered.release();
    await release.ready;
    expect((await fixture.services.read.revalidate(scope, plan)).userGroupIds).toEqual([groupId]);
    events.push('read');
  });
  await entered.ready;
  const revoke = fixture.run(scenario, 'exclusive', async (scope, proof) => {
    events.push('revoke');
    const connection = fixture.services.database.resolve(
      scope,
      fixture.services.authentication.resolve(proof),
    );
    await connection.execute(
      sql`DELETE FROM access.user_groups WHERE tenant_id=${scenario.tenantId}`,
    );
    await connection.execute(
      sql`UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=${scenario.tenantId}`,
    );
  });
  await waitForWaiter(blocker)
    .then(() => {
      expect(events).toEqual([]);
    })
    .finally(release.release);
  await Promise.all([read, revoke]);
  expect(events).toEqual(['read', 'revoke']);
  expect(await currentGroups(scenario)).toEqual([]);
});
it('linearizes exclusive revocation before an overlapping read and returns only current grants', async () => {
  const { scenario } = await seed();
  const entered = gate();
  const release = gate();
  let blocker = 0;
  const revoke = fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const connection = fixture.services.database.resolve(
      scope,
      fixture.services.authentication.resolve(proof),
    );
    await connection.execute(
      sql`DELETE FROM access.user_groups WHERE tenant_id=${scenario.tenantId}`,
    );
    await connection.execute(
      sql`UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=${scenario.tenantId}`,
    );
    const pid = (await connection.execute(sql`SELECT pg_backend_pid() AS pid`)).rows[0]?.['pid'];
    if (typeof pid !== 'number') throw new Error('Missing backend identity');
    blocker = pid;
    entered.release();
    await release.ready;
  });
  await entered.ready;
  let readFinished = false;
  const read = currentGroups(scenario).then((value) => {
    readFinished = true;
    return value;
  });
  await waitForWaiter(blocker)
    .then(() => {
      expect(readFinished).toBe(false);
    })
    .finally(release.release);
  await revoke;
  expect(await read).toEqual([]);
});
it('rejects a read plan when the actual database session clock expires while scope is held', async () => {
  const scenario = await fixture.seed();
  await fixture.database.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '2 seconds' WHERE id=$1",
    [scenario.sessionId],
  );
  await expect(
    fixture.run(scenario, 'shared', async (scope, proof) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const plan = await fixture.services.read.create(scope, context);
      const connection = fixture.services.database.resolve(
        scope,
        fixture.services.authentication.resolve(proof),
      );
      await connection.execute(sql`SELECT pg_sleep(2.2)`);
      await fixture.services.read.revalidate(scope, plan);
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});

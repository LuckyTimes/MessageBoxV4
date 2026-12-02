import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  openLocalAuthAcceptanceFixture,
  barrier,
  type LocalAuthAcceptanceFixture,
} from '../fixtures/local-auth-acceptance.js';
let fixture: LocalAuthAcceptanceFixture;
beforeAll(async () => {
  fixture = await openLocalAuthAcceptanceFixture();
});
afterAll(async () => {
  await fixture.close();
});
it('consumes one shared bootstrap once under simultaneous actual local login', async () => {
  const s = await fixture.terminal.scenario();
  const input = await fixture.input(s);
  const results = await Promise.allSettled([
    fixture.services.login.execute(input),
    fixture.services.login.execute(input),
  ]);
  expect(results.filter((v) => v.status === 'fulfilled')).toHaveLength(1);
  expect(results.filter((v) => v.status === 'rejected')).toHaveLength(1);
  const rows = await fixture.terminal.seed.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM identity.local_auth_sessions WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect(rows.rows).toEqual([{ n: 2 }]);
});
it('allows independent bootstrap logins without inventing a single-session policy', async () => {
  const s = await fixture.terminal.scenario();
  const first = await fixture.input(s),
    second = await fixture.input(s);
  const results = await Promise.all([
    fixture.services.login.execute(first),
    fixture.services.login.execute(second),
  ]);
  expect(results[0].credential).not.toBe(results[1].credential);
  expect((await fixture.services.restore.execute(results[0].credential)).principal.tenantId).toBe(
    s.tenantId,
  );
  expect((await fixture.services.restore.execute(results[1].credential)).principal.tenantId).toBe(
    s.tenantId,
  );
});
it('rejects login waiting behind a committed actual owner self-disable fence', async () => {
  const s = await fixture.terminal.scenario();
  const input = await fixture.input(s);
  const disabling = await fixture.terminal.operation(s, { userEnabled: false });
  const entered = barrier(),
    release = barrier();
  const action = disabling.workflow.action;
  let blocker = 0;
  disabling.workflow.action = async (scope) => {
    await action(scope);
    blocker = await fixture.backend(scope, s);
    entered.release();
    await release.ready;
  };
  const committed = disabling.executor.execute(disabling.intent);
  await entered.ready;
  const login = fixture.services.login.execute(input);
  const rejected = expect(login).rejects.toThrow();
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    release.release();
  }
  await committed;
  await rejected;
  await expect(
    fixture.services.bootstrap.require(input.bootstrapCredential, input.csrfToken),
  ).resolves.toBeUndefined();
  const rows = await fixture.terminal.seed.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM identity.local_auth_sessions WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect(rows.rows).toEqual([{ n: 1 }]);
});
it('orders login before queued self-disable then refuses the newly issued cookie afterwards', async () => {
  const s = await fixture.terminal.scenario();
  const input = await fixture.input(s);
  const disabling = await fixture.terminal.operation(s, { userEnabled: false });
  const entered = barrier(),
    release = barrier();
  const activate = fixture.services.workflow.activate.bind(fixture.services.workflow);
  let blocker = 0;
  const spy = vi
    .spyOn(fixture.services.workflow, 'activate')
    .mockImplementationOnce(async (...args) => {
      await activate(...args);
      blocker = await fixture.backend(args[0], s);
      entered.release();
      await release.ready;
    });
  const login = fixture.services.login.execute(input);
  await entered.ready;
  const disabled = disabling.executor.execute(disabling.intent);
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    release.release();
  }
  const result = await login;
  await disabled;
  spy.mockRestore();
  await expect(fixture.services.restore.execute(result.credential)).rejects.toThrow();
});
it('rolls actual bootstrap consume and session insert back after a post-activation SQL fault', async () => {
  const s = await fixture.terminal.scenario();
  const input = await fixture.input(s);
  const activate = fixture.services.workflow.activate.bind(fixture.services.workflow);
  const spy = vi
    .spyOn(fixture.services.workflow, 'activate')
    .mockImplementationOnce(async (...args) => {
      await activate(...args);
      await fixture.terminal.core.database
        .resolve(args[0], { tenantId: s.tenantId, actorId: s.actorId })
        .execute(sql`SELECT 1/0`);
    });
  try {
    await expect(fixture.services.login.execute(input)).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  await fixture.services.bootstrap.require(input.bootstrapCredential, input.csrfToken);
  expect((await fixture.services.restore.execute(s.cookie)).principal.userId).toBe(s.actorId);
  const rows = await fixture.terminal.seed.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM identity.local_auth_sessions WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect(rows.rows).toEqual([{ n: 1 }]);
});
it('finishes a real restore before queued logout and denies every subsequent restore', async () => {
  const s = await fixture.terminal.scenario();
  const input = await fixture.input(s);
  const session = await fixture.services.login.execute(input);
  const entered = barrier(),
    release = barrier();
  let blocker = 0;
  const read = fixture.terminal.core.reader.findCurrent.bind(fixture.terminal.core.reader);
  const spy = vi
    .spyOn(fixture.terminal.core.reader, 'findCurrent')
    .mockImplementationOnce(async (...args) => {
      const result = await read(...args);
      blocker = await fixture.backend(args[0], s);
      entered.release();
      await release.ready;
      return result;
    });
  const restoring = fixture.services.restore.execute(session.credential);
  await entered.ready;
  const logout = fixture.services.logout.execute({
    credential: session.credential,
    csrfToken: session.csrfToken,
  });
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    release.release();
  }
  expect((await restoring).principal.userId).toBe(s.actorId);
  await logout;
  spy.mockRestore();
  await expect(fixture.services.restore.execute(session.credential)).rejects.toThrow();
});

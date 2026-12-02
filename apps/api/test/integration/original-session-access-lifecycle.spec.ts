import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { originalAccessSuite } from '../fixtures/original-session-access-state.js';
const suite = originalAccessSuite();
const { setup, changed, absent } = suite;
const restrictions = [
  [
    'selected empty',
    "UPDATE access.user_send_policies SET mode='selected',config_version=config_version+1 WHERE tenant_id=$1",
  ],
  ['current group', 'DELETE FROM access.user_groups WHERE tenant_id=$1'],
  ['disabled account', 'UPDATE connections.accounts SET enabled=false WHERE tenant_id=$1'],
  [
    'disconnected account',
    'UPDATE connections.accounts SET native_connected=false WHERE tenant_id=$1',
  ],
  [
    'unknown account readiness',
    'UPDATE connections.accounts SET native_connected=NULL WHERE tenant_id=$1',
  ],
  [
    'revoked auth session',
    'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp() WHERE tenant_id=$1',
  ],
  [
    'auth revision',
    'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE tenant_id=$1',
  ],
  [
    'membership revision',
    'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE tenant_id=$1',
  ],
  [
    'disabled user',
    'UPDATE identity.users SET enabled=false WHERE tenant_id=$1 AND id IN (SELECT user_id FROM identity.local_auth_sessions WHERE tenant_id=$1)',
  ],
  ['disabled membership', 'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1'],
  [
    'disabled tenant',
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
  ],
] as const;
it.each(restrictions)('rejects initial %s', async (_name, sql) => {
  const input = await setup();
  await changed(input, sql);
  expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({ ok: false });
  await absent(input);
});
it.each(restrictions)('rolls back staged work at final %s fence', async (_name, sql) => {
  const input = await setup();
  const run = suite.production.start({ op: 'run', ...input, pause: true });
  await run.ready;
  try {
    await changed(input, sql);
  } finally {
    run.release();
  }
  expect(await run.done).toMatchObject({ ok: false });
  await absent(input);
});
it.each([
  'archived',
  'generation',
  'assignment',
  'session',
  'owner',
  'association',
  'tenant',
] as const)('denies stale/wrong resource %s', async (kind) => {
  const input = await setup();
  const resource = { ...input.resource };
  if (kind === 'archived') resource.isArchived = true;
  if (kind === 'generation') resource.dialogGeneration++;
  if (kind === 'assignment') resource.assignmentVersion++;
  if (kind === 'session') resource.activeSession = { ...resource.activeSession, id: randomUUID() };
  if (kind === 'owner')
    resource.activeSession = { ...resource.activeSession, ownerUserId: randomUUID() };
  if (kind === 'association') resource.conversationAccountIds = [];
  if (kind === 'tenant') resource.tenantId = randomUUID();
  expect(await suite.production.start({ op: 'run', ...input, resource }).done).toMatchObject({
    ok: false,
  });
  await absent(input);
});
it('rejects replaced owning resource at final fence', async () => {
  const input = await setup();
  expect(
    await suite.production.start({ op: 'run', ...input, reissue: { dialogGeneration: 2 } }).done,
  ).toMatchObject({ ok: false });
  await absent(input);
});
it('rejects closed permission and context', async () => {
  const input = await setup();
  expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({ ok: true });
  expect(await suite.production.start({ op: 'closed-permission', ...input }).done).toMatchObject({
    ok: false,
  });
  expect(await suite.production.start({ op: 'closed-context', ...input }).done).toMatchObject({
    ok: false,
  });
});
it('retains selected-empty denial for tenant admin', async () => {
  const input = await setup('tenant_admin');
  await changed(input, restrictions[0][1]);
  expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({ ok: false });
});
it('retains the original-account transfer reply exception with current group and owner', async () => {
  const input = await setup();
  await changed(input, 'DELETE FROM access.account_groups WHERE tenant_id=$1');
  expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({ ok: true });
});
it('uses account intersections for null current group fallback', async () => {
  const input = await setup();
  expect(
    await suite.production.start({
      op: 'run',
      ...input,
      resource: { ...input.resource, currentGroupId: null },
    }).done,
  ).toMatchObject({ ok: true });
  await changed(input, 'DELETE FROM access.account_groups WHERE tenant_id=$1');
  expect(
    await suite.production.start({
      op: 'run',
      ...input,
      resource: { ...input.resource, currentGroupId: null },
    }).done,
  ).toMatchObject({ ok: false });
});
it('rolls back at fixed original expiry without renewing the reference', async () => {
  const input = await setup();
  await suite.fixture.terminal.seed.database.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '2 seconds' WHERE tenant_id=$1",
    [input.s.tenantId],
  );
  input.reference = await suite.production.capture(input.s);
  const run = suite.production.start({ op: 'run', ...input, pause: true });
  await run.ready;
  try {
    await suite.fixture.terminal.seed.database.admin.query('SELECT pg_sleep(2.05)');
  } finally {
    run.release();
  }
  expect(await run.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
  await absent(input);
});
it('commits Access work before queued actual logout then rejects replay', async () => {
  const input = await setup();
  const run = suite.production.start({ op: 'run', ...input, pause: true });
  const blocker = await run.ready;
  const revoke = suite.production.start({ op: 'logout', ...input });
  try {
    await suite.fixture.waitBlocked(blocker);
  } finally {
    run.release();
  }
  expect(await run.done).toMatchObject({ ok: true });
  expect(await revoke.done).toMatchObject({ ok: true });
  expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({ ok: false });
});
it('commits actual logout before queued Access work', async () => {
  const input = await setup();
  const revoke = suite.production.start({ op: 'hold-logout', ...input });
  const blocker = await revoke.ready;
  const run = suite.production.start({ op: 'run', ...input });
  try {
    await suite.fixture.waitBlocked(blocker);
  } finally {
    revoke.release();
  }
  expect(await revoke.done).toMatchObject({ ok: true });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
  await absent(input);
});

it('commits original Access send before queued real owning policy restriction then denies replay', async () => {
  const input = await setup('tenant_admin');
  const run = suite.production.start({ op: 'run', ...input, pause: true });
  const blocker = await run.ready;
  const restriction = suite.production.start({ op: 'restrict', ...input });
  try {
    await suite.fixture.waitBlocked(blocker);
  } finally {
    run.release();
  }
  expect(await run.done).toMatchObject({ ok: true });
  expect(await restriction.done).toMatchObject({ ok: true, value: { changed: true } });
  expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({
    ok: false,
    code: 'ACCESS_DENIED',
  });
});
it('commits real owning policy restriction before queued original Access send', async () => {
  const input = await setup('tenant_admin');
  const restriction = suite.production.start({ op: 'restrict', ...input, pause: true });
  const blocker = await restriction.ready;
  const run = suite.production.start({ op: 'run', ...input });
  try {
    await suite.fixture.waitBlocked(blocker);
  } finally {
    restriction.release();
  }
  expect(await restriction.done).toMatchObject({ ok: true, value: { changed: true } });
  expect(await run.done).toMatchObject({ ok: false, code: 'ACCESS_DENIED' });
  await absent(input);
});

import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  openMembershipTerminalFixture,
  terminalHeaders,
  type MembershipTerminalFixture,
} from '../fixtures/local-membership-terminal-session.js';
let fixture: MembershipTerminalFixture;
beforeAll(async () => {
  fixture = await openMembershipTerminalFixture();
});
afterAll(async () => {
  await fixture.close();
});
it('commits actual owner role change with one exact current session revoke', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s, { role: 'manager', hasOwnerGrant: false });
  await operation.executor.execute(operation.intent);
  expect(await fixture.session(s)).toMatchObject({ version: '2', revoked: true });
  await expect(fixture.run(s, 'shared', () => Promise.resolve())).rejects.toThrow();
  expect(() => fixture.core.facade.resolve(operation.intent)).toThrow();
});
it('keeps name-only actual owner receipt session version expiry and csrf unchanged', async () => {
  const s = await fixture.scenario();
  const before = await fixture.session(s);
  const operation = await fixture.operation(s);
  await operation.executor.execute(operation.intent);
  expect(await fixture.session(s)).toEqual(before);
  await fixture.run(s, 'shared', async (scope, proof) => {
    await fixture.core.authentication.revalidate(scope, proof);
    expect((await fixture.core.identity.findMembership(scope, { userId: s.actorId }))?.name).toBe(
      'Changed',
    );
  });
});
it.each([
  ['duplicate cookie', { cookie: 'duplicate' }],
  ['authorization', { authorization: 'Bearer denied' }],
  ['missing origin', { origin: undefined }],
  ['wrong origin', { origin: 'https://other.example.invalid' }],
  ['missing csrf', { csrfToken: undefined }],
  ['wrong csrf', { csrfToken: 'X'.repeat(43) }],
])('rejects %s before publishing a terminal intent', async (kind, override) => {
  const s = await fixture.scenario();
  const headers = terminalHeaders(s);
  const changed =
    kind === 'duplicate cookie'
      ? { cookie: 'mb_session=' + s.cookie + ';mb_session=' + s.cookie }
      : override;
  await expect(fixture.core.facade.prepare({ ...headers, ...changed })).rejects.toThrow();
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('checks stored csrf again after preparation under the terminal authority fence', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s);
  await fixture.seed.database.admin.query(
    'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2',
    [Buffer.alloc(32, 9), s.sessionId],
  );
  await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('requires an actual revoke row change instead of trusting a void repository result', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s, { role: 'manager', hasOwnerGrant: false });
  const revoke = vi
    .spyOn(fixture.core.reader, 'revokePredecessor')
    .mockResolvedValueOnce(undefined);
  try {
    await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  } finally {
    revoke.mockRestore();
  }
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
  await fixture.run(s, 'shared', async (scope) => {
    expect((await fixture.core.identity.findMembership(scope, { userId: s.actorId }))?.role).toBe(
      'tenant_admin',
    );
  });
});
it('rolls back revoke and actual identity poststate after an exact final row-version mismatch', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s, { role: 'manager', hasOwnerGrant: false });
  const apply = operation.workflow.action;
  operation.workflow.action = async (scope) => {
    await apply(scope);
    await fixture.core.database
      .resolve(scope, fixture.core.facade.resolve(operation.intent))
      .execute(
        sql`UPDATE identity.local_auth_sessions SET row_version=row_version+1 WHERE id=${s.sessionId}::uuid`,
      );
  };
  await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('rolls back all owning identity and session effects after a real post-revoke SQL fault', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s, { role: 'manager', hasOwnerGrant: false });
  const apply = operation.workflow.action;
  operation.workflow.action = async (scope) => {
    await apply(scope);
    await fixture.core.database
      .resolve(scope, fixture.core.facade.resolve(operation.intent))
      .execute(sql`SELECT 1/0`);
  };
  await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('detects an exact csrf change after mutation without publishing committed success', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s);
  const apply = operation.workflow.action;
  operation.workflow.action = async (scope) => {
    await apply(scope);
    await fixture.core.database
      .resolve(scope, fixture.core.facade.resolve(operation.intent))
      .execute(
        sql`UPDATE identity.local_auth_sessions SET csrf_hash=${Buffer.alloc(32, 9)}::bytea WHERE id=${s.sessionId}::uuid`,
      );
  };
  await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('revalidates exact workspace lifecycle and namespace after mutation', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s);
  const apply = operation.workflow.action;
  operation.workflow.action = async (scope) => {
    await apply(scope);
    await fixture.core.database
      .resolve(scope, fixture.core.facade.resolve(operation.intent))
      .execute(
        sql`UPDATE workspaces.workspaces SET lifecycle_revision=lifecycle_revision+1 WHERE id=${s.tenantId}::uuid`,
      );
  };
  await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});

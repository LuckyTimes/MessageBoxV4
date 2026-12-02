import { randomUUID } from 'node:crypto';
import { MessageBoxProvisionWorkspaceResponse } from '@app/contracts';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxChangeWorkspaceLifecycleResponse } from '@app/contracts';
import { openLifecycleFaultFixture } from '../fixtures/workspace-lifecycle.js';
import { openLocalAuthFixture } from '../fixtures/local-auth.js';

let fixture: Awaited<ReturnType<typeof openLifecycleFaultFixture>>;
let local: Awaited<ReturnType<typeof openLocalAuthFixture>>;
beforeAll(async () => {
  fixture = await openLifecycleFaultFixture();
  local = await openLocalAuthFixture();
}, 30000);
afterAll(async () => {
  await local.close();
  await fixture.close();
});
async function snapshot(tenantId: string) {
  const result = await fixture.platform.database.admin.query<Record<string, unknown>>(
    'SELECT id,display_name,state,lifecycle_revision,provisioning_operation_id FROM workspaces.workspaces WHERE id=$1',
    [tenantId],
  );
  return result.rows;
}
async function auditCount(tenantId: string): Promise<number> {
  const result = await fixture.platform.database.admin.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM audit.events WHERE tenant_id=$1 AND action='workspace.suspend'",
    [tenantId],
  );
  return result.rows[0]?.count ?? -1;
}
async function setup() {
  const a = await local.seed({ actorOwner: true });
  const b = await local.seed();
  const principal = await fixture.platform.seed();
  const active = () =>
    local.run(a, 'shared', (scope) => local.services.workspace.requireActive(scope));
  return {
    a,
    b,
    principal,
    active,
    before: await snapshot(a.tenantId),
    other: await snapshot(b.tenantId),
  };
}
async function requireFailure(response: Response) {
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(503);
  expect(MessageBoxApiError.parse(body).error.code).toBe('DEPENDENCY_UNAVAILABLE');
  expect(JSON.stringify(body)).not.toMatch(/division|synthetic lifecycle unknown|SELECT|password/i);
}
it('rolls back a real state UPDATE failure and permits one retry with the same revision', async () => {
  const context = await setup();
  await fixture.arm(context.a.tenantId, 'save');
  await requireFailure(await fixture.change(context.principal, context.a.tenantId, 1));
  expect(await snapshot(context.a.tenantId)).toEqual(context.before);
  expect(await snapshot(context.b.tenantId)).toEqual(context.other);
  expect(await auditCount(context.a.tenantId)).toBe(0);
  await expect(context.active()).resolves.toMatchObject({ lifecycleRevision: 1 });
  expect((await fixture.change(context.principal, context.a.tenantId, 1)).status).toBe(200);
  expect(await auditCount(context.a.tenantId)).toBe(1);
});
it('rolls back a diagnostic INSERT on actual SQL error and commits the authorized suspend', async () => {
  const context = await setup();
  await fixture.arm(context.a.tenantId, 'audit-recoverable');
  const response = await fixture.change(context.principal, context.a.tenantId, 1);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  expect(MessageBoxChangeWorkspaceLifecycleResponse.parse(body)).toMatchObject({
    changed: true,
    workspace: { id: context.a.tenantId, state: 'suspended', lifecycleRevision: 2 },
  });
  expect(await auditCount(context.a.tenantId)).toBe(0);
  expect(await snapshot(context.b.tenantId)).toEqual(context.other);
  await expect(context.active()).rejects.toThrow();
});
it('aborts the outer lifecycle transaction on an unknown fatal audit failure', async () => {
  const context = await setup();
  await fixture.arm(context.a.tenantId, 'audit-fatal');
  await requireFailure(await fixture.change(context.principal, context.a.tenantId, 1));
  expect(await snapshot(context.a.tenantId)).toEqual(context.before);
  expect(await snapshot(context.b.tenantId)).toEqual(context.other);
  expect(await auditCount(context.a.tenantId)).toBe(0);
  await expect(context.active()).resolves.toMatchObject({ lifecycleRevision: 1 });
});
it('orders an admitted shared operation before actual blocked exclusive suspend acquisition', async () => {
  const context = await setup();
  await fixture.arm(context.a.tenantId, 'barrier');
  const entered = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const holdDeadline = setTimeout(() => {
    release.resolve(undefined);
  }, 900);
  const held = local.run(context.a, 'shared', async (scope) => {
    await local.services.workspace.requireActive(scope);
    entered.resolve(undefined);
    await release.promise;
  });
  let pending: Promise<Response> | undefined;
  try {
    await Promise.race([entered.promise, held]);
    const blocked = fixture.blocked();
    let settled = false;
    pending = fixture.change(context.principal, context.a.tenantId, 1);
    void pending.then(() => {
      settled = true;
    });
    await blocked;
    expect(settled).toBe(false);
    expect(await snapshot(context.a.tenantId)).toEqual(context.before);
    release.resolve(undefined);
    await held;
    expect((await pending).status).toBe(200);
    expect(await auditCount(context.a.tenantId)).toBe(1);
    expect(await snapshot(context.b.tenantId)).toEqual(context.other);
    await expect(context.active()).rejects.toThrow();
  } finally {
    clearTimeout(holdDeadline);
    release.resolve(undefined);
    await held;
    await pending;
  }
});

async function resourceFingerprint(tenantId: string) {
  const result = await fixture.platform.database.admin.query<{
    kind: string;
    count: number;
    digest: string;
  }>(
    `SELECT 'contacts' AS kind,count(*)::int AS count,md5(coalesce(string_agg(to_jsonb(c)::text,',' ORDER BY id),'')) AS digest FROM messaging.contacts c WHERE tenant_id=$1
    UNION ALL SELECT 'users',count(*)::int,md5(coalesce(string_agg(to_jsonb(c)::text,',' ORDER BY id),'')) FROM identity.users c WHERE tenant_id=$1
    UNION ALL SELECT 'sessions',count(*)::int,md5(coalesce(string_agg(to_jsonb(c)::text,',' ORDER BY id),'')) FROM identity.local_auth_sessions c WHERE tenant_id=$1
    UNION ALL SELECT 'credentials',count(*)::int,md5(coalesce(string_agg(to_jsonb(c)::text,',' ORDER BY user_id),'')) FROM identity.password_credentials c WHERE tenant_id=$1`,
    [tenantId],
  );
  return result.rows;
}
it('creates B without A contacts or auth rows and suspends A without purging its canaries', async () => {
  const a = await local.seed({ actorOwner: true });
  const principal = await fixture.platform.seed();
  const contactId = randomUUID();
  await fixture.platform.database.admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) VALUES($1,$2,'contact','Synthetic company A canary')",
    [contactId, a.tenantId],
  );
  await fixture.platform.database.admin.query(
    "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]')",
    [contactId, a.tenantId],
  );
  const before = await resourceFingerprint(a.tenantId);
  expect(before.map((row) => row.count)).toEqual([1, 2, 1, 2]);
  const response = await fixture.platform.post(principal, {
    intentKey: randomUUID(),
    workspaceName: 'Synthetic company B',
    ownerEmail: 'b@example.test',
    ownerName: 'B owner',
    password: 'Synthetic company B credential',
  });
  expect(response.status).toBe(201);
  const b = MessageBoxProvisionWorkspaceResponse.parse(await response.json());
  expect(b.tenantId).not.toBe(a.tenantId);
  const resourcesB = await resourceFingerprint(b.tenantId);
  expect(resourcesB.map((row) => row.count)).toEqual([0, 1, 0, 1]);
  expect(await resourceFingerprint(a.tenantId)).toEqual(before);
  expect((await fixture.change(principal, a.tenantId, 1)).status).toBe(200);
  expect(await resourceFingerprint(a.tenantId)).toEqual(before);
  expect(await resourceFingerprint(b.tenantId)).toEqual(resourcesB);
});

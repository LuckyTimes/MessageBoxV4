import { openLocalAuthFixture } from '../fixtures/local-auth.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxProvisionWorkspaceResponse,
  MessageBoxWorkspaceLifecycleResponse,
  MessageBoxChangeWorkspaceLifecycleResponse,
} from '@app/contracts';
import {
  openProvisioningHttpFixture,
  type ProvisioningHttpFixture,
  type PlatformScenario,
} from '../fixtures/platform-provisioning.js';

let fixture: ProvisioningHttpFixture;
const publicOrigin = 'https://provisioning.example.invalid';
const displayName = ' Exact lifecycle кабинет 😀 ';
beforeAll(async () => {
  fixture = await openProvisioningHttpFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
});

async function create(scenario: PlatformScenario) {
  const response = await fixture.post(scenario, {
    intentKey: randomUUID(),
    workspaceName: displayName,
    ownerEmail: 'owner@example.test',
    ownerName: 'Lifecycle owner',
    password: 'synthetic lifecycle owner password',
  });
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return MessageBoxProvisionWorkspaceResponse.parse(body);
}
function headers(scenario: PlatformScenario): Record<string, string> {
  return {
    cookie: 'mb_platform_session=' + scenario.credential,
    origin: publicOrigin,
    'x-csrf-token': scenario.csrf,
    'content-type': 'application/json',
  };
}
function read(scenario: PlatformScenario, tenantId: string, extra: Record<string, string> = {}) {
  return fetch(fixture.endpoint + '/' + tenantId + '/lifecycle', {
    headers: { ...headers(scenario), ...extra },
  });
}
function change(
  scenario: PlatformScenario,
  tenantId: string,
  body: unknown,
  extra: Record<string, string> = {},
) {
  return fetch(fixture.endpoint + '/' + tenantId + '/lifecycle', {
    method: 'PATCH',
    headers: { ...headers(scenario), ...extra },
    body: JSON.stringify(body),
  });
}
async function auditCount(tenantId: string): Promise<number> {
  const result = await fixture.database.admin.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM audit.events WHERE tenant_id=$1 AND action IN ('workspace.suspend','workspace.resume')",
    [tenantId],
  );
  return result.rows[0]?.count ?? -1;
}
async function requireError(response: Response, status: number, code: string): Promise<void> {
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(status);
  expect(MessageBoxApiError.parse(body).error.code).toBe(code);
}

describe('compiled platform lifecycle HTTP with actual authorization and owning scope', () => {
  it('reads lifecycle metadata with exact name and no provisioning identifier or credentials', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    const response = await read(scenario, workspace.tenantId);
    const body: unknown = await response.json();
    expect(response.status).toBe(200);
    expect(MessageBoxWorkspaceLifecycleResponse.parse(body)).toMatchObject({
      id: workspace.tenantId,
      displayName,
      state: 'active',
      lifecycleRevision: 2,
    });
    expect(Object.keys(MessageBoxWorkspaceLifecycleResponse.parse(body)).sort()).toEqual([
      'createdAt',
      'displayName',
      'id',
      'lifecycleRevision',
      'state',
      'updatedAt',
    ]);
  });

  it('suspends only the target and resumes a suspended workspace with stable identity', async () => {
    const scenario = await fixture.seed();
    const a = await create(scenario);
    const b = await create(scenario);
    const suspended = await change(scenario, a.tenantId, {
      targetState: 'suspended',
      expectedLifecycleRevision: 2,
    });
    expect(suspended.status).toBe(200);
    expect(MessageBoxChangeWorkspaceLifecycleResponse.parse(await suspended.json())).toMatchObject({
      changed: true,
      workspace: { id: a.tenantId, state: 'suspended', lifecycleRevision: 3 },
    });
    expect(
      MessageBoxWorkspaceLifecycleResponse.parse(await (await read(scenario, b.tenantId)).json()),
    ).toMatchObject({ state: 'active', lifecycleRevision: 2 });
    const resumed = await change(scenario, a.tenantId, {
      targetState: 'active',
      expectedLifecycleRevision: 3,
    });
    expect(resumed.status).toBe(200);
    expect(MessageBoxChangeWorkspaceLifecycleResponse.parse(await resumed.json())).toMatchObject({
      changed: true,
      workspace: { id: a.tenantId, state: 'active', lifecycleRevision: 4 },
    });
    expect(await auditCount(a.tenantId)).toBe(2);
    expect(await auditCount(b.tenantId)).toBe(0);
  });

  it('keeps no-op revision and audit stable and rejects a lost-response stale retry', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    const same = await change(scenario, workspace.tenantId, {
      targetState: 'active',
      expectedLifecycleRevision: 2,
    });
    expect(same.status).toBe(200);
    expect(MessageBoxChangeWorkspaceLifecycleResponse.parse(await same.json()).changed).toBe(false);
    expect(await auditCount(workspace.tenantId)).toBe(0);
    expect(
      (
        await change(scenario, workspace.tenantId, {
          targetState: 'suspended',
          expectedLifecycleRevision: 2,
        })
      ).status,
    ).toBe(200);
    await requireError(
      await change(scenario, workspace.tenantId, {
        targetState: 'suspended',
        expectedLifecycleRevision: 2,
      }),
      409,
      'VERSION_CONFLICT',
    );
    expect(await auditCount(workspace.tenantId)).toBe(1);
  });

  it('allows one CAS winner for two concurrent requests using the same revision', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    const start = Promise.withResolvers<undefined>();
    const submit = async () => {
      await start.promise;
      return change(scenario, workspace.tenantId, {
        targetState: 'suspended',
        expectedLifecycleRevision: 2,
      });
    };
    const first = submit();
    const second = submit();
    start.resolve(undefined);
    const responses = await Promise.all([first, second]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await auditCount(workspace.tenantId)).toBe(1);
  });

  it('requires CSRF for mutation but permits a same-origin GET without CSRF or Origin', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    const get = await fetch(fixture.endpoint + '/' + workspace.tenantId + '/lifecycle', {
      headers: { cookie: headers(scenario)['cookie'] ?? '' },
    });
    expect(get.status).toBe(200);
    await requireError(
      await change(
        scenario,
        workspace.tenantId,
        { targetState: 'suspended', expectedLifecycleRevision: 2 },
        { 'x-csrf-token': '' },
      ),
      401,
      'SESSION_UNAVAILABLE',
    );
    expect(await auditCount(workspace.tenantId)).toBe(0);
  });

  it('rejects bearer overlays even when a valid platform cookie is present', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    await requireError(
      await read(scenario, workspace.tenantId, { authorization: 'Bearer forged' }),
      401,
      'SESSION_UNAVAILABLE',
    );
    expect(await auditCount(workspace.tenantId)).toBe(0);
  });

  it('rechecks platform grants and denies a revoked principal without changing lifecycle', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    await fixture.database.admin.query(
      'UPDATE identity.platform_grants SET enabled=false,grant_revision=grant_revision+1 WHERE principal_id=$1',
      [scenario.principalId],
    );
    await requireError(
      await change(scenario, workspace.tenantId, {
        targetState: 'suspended',
        expectedLifecycleRevision: 2,
      }),
      401,
      'SESSION_UNAVAILABLE',
    );
    expect(await auditCount(workspace.tenantId)).toBe(0);
    const state = await fixture.database.admin.query<{ state: string }>(
      'SELECT state FROM workspaces.workspaces WHERE id=$1',
      [workspace.tenantId],
    );
    expect(state.rows[0]?.state).toBe('active');
  });

  it('returns a masked missing-target result after platform authorization', async () => {
    const scenario = await fixture.seed();
    await requireError(await read(scenario, randomUUID()), 404, 'RESOURCE_UNAVAILABLE');
  });

  it('rejects a provisioning transition and caller-supplied authority fields', async () => {
    const scenario = await fixture.seed();
    const workspace = await create(scenario);
    await requireError(
      await change(scenario, workspace.tenantId, {
        targetState: 'provisioning',
        expectedLifecycleRevision: 2,
      }),
      422,
      'VALIDATION_FAILED',
    );
    await requireError(
      await change(scenario, workspace.tenantId, {
        targetState: 'suspended',
        expectedLifecycleRevision: 2,
        platformAdmin: true,
      }),
      422,
      'VALIDATION_FAILED',
    );
    expect(await auditCount(workspace.tenantId)).toBe(0);
  });
});

it('denies a real tenant operation after committed suspend and preserves the other tenant', async () => {
  const local = await openLocalAuthFixture();
  try {
    const a = await local.seed({ actorOwner: true });
    const b = await local.seed();
    const principal = await fixture.seed();
    const active = () =>
      local.run(a, 'shared', (scope) => local.services.workspace.requireActive(scope));
    expect(await active()).toMatchObject({ tenantId: a.tenantId, lifecycleRevision: 1 });
    const response = await change(principal, a.tenantId, {
      targetState: 'suspended',
      expectedLifecycleRevision: 1,
    });
    expect(response.status).toBe(200);
    await expect(active()).rejects.toThrow();
    expect(
      await local.run(b, 'shared', (scope) => local.services.workspace.requireActive(scope)),
    ).toMatchObject({ tenantId: b.tenantId, lifecycleRevision: 1 });
    expect(await auditCount(a.tenantId)).toBe(1);
    const users = await local.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM identity.users WHERE tenant_id=$1',
      [a.tenantId],
    );
    expect(users.rows[0]?.count).toBe(2);
  } finally {
    await local.close();
  }
});

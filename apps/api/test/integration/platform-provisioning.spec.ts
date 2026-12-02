import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxProvisionWorkspaceResponse } from '@app/contracts';
import {
  openProvisioningHttpFixture,
  type ProvisioningHttpFixture,
  type PlatformScenario,
} from '../fixtures/platform-provisioning.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';

let fixture: ProvisioningHttpFixture;
function command() {
  return {
    intentKey: randomUUID(),
    workspaceName: ' Exact workspace 😀 ',
    ownerEmail: 'owner@example.test',
    ownerName: ' Initial owner ',
    password: 'synthetic owner password 024',
  };
}
async function intents(scenario: PlatformScenario): Promise<number> {
  const result = await fixture.database.admin.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2',
    [fixture.deploymentId, scenario.principalId],
  );
  return result.rows[0]?.count ?? -1;
}
async function create(scenario: PlatformScenario, input = command()) {
  const response = await fixture.post(scenario, input);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return MessageBoxProvisionWorkspaceResponse.parse(body);
}
beforeAll(async () => {
  fixture = await openProvisioningHttpFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
});

describe('compiled provisioning HTTP with actual platform authority and atomic owning operations', () => {
  it('creates active workspace, eligible owner and initial Access state atomically', async () => {
    const scenario = await fixture.seed();
    const input = command();
    const result = await create(scenario, input);
    const workspace = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT state,display_name,lifecycle_revision::int AS revision,provisioning_operation_id FROM workspaces.workspaces WHERE id=$1',
      [result.tenantId],
    );
    expect(workspace.rows).toEqual([
      {
        state: 'active',
        display_name: input.workspaceName,
        revision: 2,
        provisioning_operation_id: result.operationId,
      },
    ]);
    const owner = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT u.id,u.email,u.name,u.enabled,m.role,m.enabled AS membership_enabled,m.has_owner_grant FROM identity.users u JOIN identity.memberships m ON m.tenant_id=u.tenant_id AND m.user_id=u.id WHERE u.tenant_id=$1',
      [result.tenantId],
    );
    expect(owner.rows).toEqual([
      {
        id: result.ownerId,
        email: input.ownerEmail,
        name: input.ownerName,
        enabled: true,
        role: 'tenant_admin',
        membership_enabled: true,
        has_owner_grant: true,
      },
    ]);
    const policy = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT user_id,mode,config_version::int AS version FROM access.user_send_policies WHERE tenant_id=$1',
      [result.tenantId],
    );
    expect(policy.rows).toEqual([{ user_id: result.ownerId, mode: 'inherit', version: 1 }]);
    const revisions = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT access_revision::int AS revision FROM access.authority_revisions WHERE tenant_id=$1',
      [result.tenantId],
    );
    expect(revisions.rows).toEqual([{ revision: 2 }]);
    const changes = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT kind,access_revision::int AS revision FROM access.change_intents WHERE tenant_id=$1',
      [result.tenantId],
    );
    expect(changes.rows).toEqual([{ kind: 'access_changed', revision: 2 }]);
    const credential = await fixture.database.admin.query<{ encoded_hash: string }>(
      'SELECT encoded_hash FROM identity.password_credentials WHERE tenant_id=$1 AND user_id=$2',
      [result.tenantId, result.ownerId],
    );
    expect(
      await new PasswordCodecAdapter().verify(
        input.password,
        credential.rows[0]?.encoded_hash ?? '',
      ),
    ).toBe('matched');
    expect(Object.keys(result).sort()).toEqual(['operationId', 'ownerId', 'state', 'tenantId']);
  });

  it('creates isolated A and B without copying credentials, sessions or contacts', async () => {
    const scenario = await fixture.seed();
    const a = await create(scenario);
    const b = await create(scenario);
    expect(a.tenantId).not.toBe(b.tenantId);
    expect(a.ownerId).not.toBe(b.ownerId);
    const content = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])) AS contacts,(SELECT count(*)::int FROM identity.local_auth_sessions WHERE tenant_id=ANY($1::uuid[])) AS sessions,(SELECT count(*)::int FROM identity.password_credentials WHERE tenant_id=ANY($1::uuid[])) AS credentials',
      [[a.tenantId, b.tenantId]],
    );
    expect(content.rows).toEqual([{ contacts: 0, sessions: 0, credentials: 2 }]);
  });

  it('returns the same operation for parallel requests and creates only one owner', async () => {
    const scenario = await fixture.seed();
    const input = command();
    const results = await Promise.all([create(scenario, input), create(scenario, input)]);
    expect(results[0]).toEqual(results[1]);
    expect(await intents(scenario)).toBe(1);
    const rows = await fixture.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM identity.memberships WHERE tenant_id=$1',
      [results[0].tenantId],
    );
    expect(rows.rows[0]?.count).toBe(1);
  });

  it('rejects conflicting payload reuse without replacing the completed result', async () => {
    const scenario = await fixture.seed();
    const input = command();
    const first = await create(scenario, input);
    const response = await fixture.post(scenario, { ...input, workspaceName: 'Changed' });
    expect(response.status).toBe(409);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await create(scenario, input)).toEqual(first);
    expect(await intents(scenario)).toBe(1);
  });

  it('recovers the same durable result after the first response body is discarded', async () => {
    const scenario = await fixture.seed();
    const input = command();
    const first = await fixture.post(scenario, input);
    expect(first.status).toBe(201);
    await first.body?.cancel();
    const result = await create(scenario, input);
    const row = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT id,tenant_id,owner_id,state FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2 AND intent_key=$3',
      [fixture.deploymentId, scenario.principalId, input.intentKey],
    );
    expect(row.rows).toEqual([
      {
        id: result.operationId,
        tenant_id: result.tenantId,
        owner_id: result.ownerId,
        state: 'completed',
      },
    ]);
  });

  it('keeps the same intent key isolated between different platform actors', async () => {
    const a = await fixture.seed();
    const b = await fixture.seed();
    const input = command();
    const first = await create(a, input);
    const second = await create(b, input);
    expect(first.tenantId).not.toBe(second.tenantId);
    expect(await intents(a)).toBe(1);
    expect(await intents(b)).toBe(1);
  });

  it('denies completed replay after platform grant revocation', async () => {
    const scenario = await fixture.seed();
    const input = command();
    await create(scenario, input);
    await fixture.database.admin.query(
      'UPDATE identity.platform_grants SET enabled=false,grant_revision=grant_revision+1 WHERE principal_id=$1',
      [scenario.principalId],
    );
    const response = await fixture.post(scenario, input);
    expect(response.status).toBe(401);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('SESSION_UNAVAILABLE');
    expect(await intents(scenario)).toBe(1);
  });

  it('denies missing platform cookie and wrong CSRF without allocating a ledger row', async () => {
    const scenario = await fixture.seed();
    const missing = await fixture.post(scenario, command(), { cookie: '' });
    const csrf = await fixture.post(scenario, command(), { 'x-csrf-token': 'A'.repeat(43) });
    expect(missing.status).toBe(401);
    expect(csrf.status).toBe(401);
    expect(await intents(scenario)).toBe(0);
  });

  it('rejects caller tenant and platform role fields before allocation', async () => {
    const scenario = await fixture.seed();
    const response = await fixture.post(scenario, {
      ...command(),
      tenantId: randomUUID(),
      role: 'platform_admin',
    });
    expect(response.status).toBe(422);
    expect(await intents(scenario)).toBe(0);
  });

  it('validates owner email and password before reserving a durable intent', async () => {
    const scenario = await fixture.seed();
    const email = await fixture.post(scenario, { ...command(), ownerEmail: 'not an email' });
    const password = await fixture.post(scenario, { ...command(), password: 'short' });
    expect(email.status).toBe(422);
    expect(password.status).toBe(422);
    expect(await intents(scenario)).toBe(0);
  });
  it('rolls failed owner creation back and retries with the durable reserved IDs', async () => {
    const scenario = await fixture.seed();
    const input = command();
    await fixture.database.admin.query('BEGIN');
    await fixture.database.admin.query(
      'LOCK TABLE identity.password_credentials IN ACCESS EXCLUSIVE MODE',
    );
    try {
      const failed = await fixture.post(scenario, input);
      expect(failed.status).toBe(503);
      expect(MessageBoxApiError.parse(await failed.json()).error.code).toBe(
        'DEPENDENCY_UNAVAILABLE',
      );
    } finally {
      await fixture.database.admin.query('ROLLBACK');
    }
    const reservation = await fixture.database.admin.query<{
      id: string;
      tenant_id: string;
      owner_id: string;
      state: string;
    }>(
      'SELECT id,tenant_id,owner_id,state FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2 AND intent_key=$3',
      [fixture.deploymentId, scenario.principalId, input.intentKey],
    );
    const row = reservation.rows[0];
    if (!row) throw new Error('Missing durable reservation after failed apply');
    expect(row.state).toBe('reserved');
    const partial = await fixture.database.admin.query<Record<string, unknown>>(
      'SELECT (SELECT count(*)::int FROM workspaces.workspaces WHERE id=$1) AS workspaces,(SELECT count(*)::int FROM identity.users WHERE tenant_id=$1) AS users,(SELECT count(*)::int FROM access.user_send_policies WHERE tenant_id=$1) AS policies',
      [row.tenant_id],
    );
    expect(partial.rows).toEqual([{ workspaces: 0, users: 0, policies: 0 }]);
    const recovered = await create(scenario, input);
    expect(recovered).toEqual({
      operationId: row.id,
      tenantId: row.tenant_id,
      ownerId: row.owner_id,
      state: 'active',
    });
  }, 15000);
});

import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { MessageBoxApiError, MessageBoxProvisionWorkspaceResponse } from '@app/contracts';
import {
  openProvisioningRecoveryFixture,
  type ProvisioningRecoveryFixture,
} from '../fixtures/platform-provisioning-recovery.js';
import type { PlatformScenario } from '../fixtures/platform-provisioning.js';
import { platformPrincipalLock } from '../../src/platform/database/platform-control.adapter.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';

let fixture: ProvisioningRecoveryFixture;
const evidence: object[] = [];
const reservationSchema = z.object({
  id: z.uuid(),
  tenant_id: z.uuid(),
  owner_id: z.uuid(),
  state: z.string(),
});
function command() {
  return {
    intentKey: randomUUID(),
    workspaceName: 'Recovery workspace',
    ownerEmail: 'owner@example.test',
    ownerName: 'Recovery owner',
    password: 'synthetic owner password 024 recovery',
  };
}
async function create(scenario: PlatformScenario, input = command()) {
  const response = await fixture.post(scenario, input);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  expect(Object.keys(z.record(z.string(), z.unknown()).parse(body)).sort()).toEqual([
    'operationId',
    'ownerId',
    'state',
    'tenantId',
  ]);
  return MessageBoxProvisionWorkspaceResponse.parse(body);
}
async function reservation(scenario: PlatformScenario, key: string) {
  const result = await fixture.platform.database.admin.query(
    'SELECT id,tenant_id,owner_id,state FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2 AND intent_key=$3',
    [fixture.platform.deploymentId, scenario.principalId, key],
  );
  return reservationSchema.parse(result.rows[0]);
}
async function counts(tenant: string) {
  const result = await fixture.platform.database.admin.query<Record<string, number>>(
    'SELECT (SELECT count(*)::int FROM workspaces.workspaces WHERE id=$1) AS workspaces,' +
      '(SELECT count(*)::int FROM identity.users WHERE tenant_id=$1) AS users,' +
      '(SELECT count(*)::int FROM identity.memberships WHERE tenant_id=$1) AS memberships,' +
      '(SELECT count(*)::int FROM identity.password_credentials WHERE tenant_id=$1) AS credentials,' +
      '(SELECT count(*)::int FROM access.user_send_policies WHERE tenant_id=$1) AS policies,' +
      '(SELECT count(*)::int FROM access.authority_revisions WHERE tenant_id=$1) AS revisions,' +
      '(SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS changes',
    [tenant],
  );
  return result.rows[0];
}
const single = {
  workspaces: 1,
  users: 1,
  memberships: 1,
  credentials: 1,
  policies: 1,
  revisions: 1,
  changes: 1,
};
const empty = {
  workspaces: 0,
  users: 0,
  memberships: 0,
  credentials: 0,
  policies: 0,
  revisions: 0,
  changes: 0,
};
async function fingerprint(tenant: string) {
  const tables = [
    'identity.users',
    'identity.memberships',
    'identity.password_credentials',
    'identity.local_auth_sessions',
    'messaging.subjects',
    'messaging.contacts',
    'access.user_send_policies',
    'access.authority_revisions',
    'access.change_intents',
  ];
  return Promise.all(
    tables.map(async (table) => {
      const result = await fixture.platform.database.admin.query<{ digest: string }>(
        "SELECT md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]')) AS digest FROM " +
          table +
          ' t WHERE tenant_id=$1',
        [tenant],
      );
      return { table, digest: result.rows[0]?.digest };
    }),
  );
}
async function seedCanaries(tenant: string, owner: string): Promise<void> {
  const admin = fixture.platform.database.admin;
  const contact = randomUUID();
  await admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) VALUES($1,$2,'contact','A only canary')",
    [contact, tenant],
  );
  await admin.query('INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,$3::jsonb)', [
    contact,
    tenant,
    '["+70000000000"]',
  ]);
  await admin.query(
    "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) SELECT $1,m.tenant_id,m.user_id,m.id,$2,$3,p.credential_revision,m.auth_revision,m.membership_revision,1,now()+interval '1 hour' FROM identity.memberships m JOIN identity.password_credentials p ON p.tenant_id=m.tenant_id AND p.user_id=m.user_id WHERE m.tenant_id=$4 AND m.user_id=$5",
    [randomUUID(), Buffer.alloc(32, 61), Buffer.alloc(32, 62), tenant, owner],
  );
}
beforeAll(async () => {
  fixture = await openProvisioningRecoveryFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
  await writeFile(
    new URL(
      '../../../../.cache/messagebox-v4/MB4-024/resume-20261112/runtime-evidence-' +
        randomUUID() +
        '.json',
      import.meta.url,
    ),
    JSON.stringify({ events: fixture.events, evidence }, null, 2) + '\n',
    { flag: 'wx' },
  );
});

describe('compiled provisioning durable recovery and owning rollback', () => {
  it('keeps seeded A data and credentials unchanged when independent B is provisioned', async () => {
    const scenario = await fixture.platform.seed();
    const inputA = command();
    const a = await create(scenario, inputA);
    await seedCanaries(a.tenantId, a.ownerId);
    const before = await fingerprint(a.tenantId);
    const inputB = { ...command(), password: 'independent synthetic B password 024' };
    const b = await create(scenario, inputB);
    expect(await fingerprint(a.tenantId)).toEqual(before);
    expect(await counts(b.tenantId)).toEqual(single);
    const rows = await fixture.platform.database.admin.query<{
      contacts: number;
      sessions: number;
      encoded_hash: string;
    }>(
      'SELECT (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts,(SELECT count(*)::int FROM identity.local_auth_sessions WHERE tenant_id=$1) AS sessions,(SELECT encoded_hash FROM identity.password_credentials WHERE tenant_id=$1 AND user_id=$2) AS encoded_hash',
      [b.tenantId, b.ownerId],
    );
    const row = z
      .object({ contacts: z.literal(0), sessions: z.literal(0), encoded_hash: z.string() })
      .parse(rows.rows[0]);
    expect(await new PasswordCodecAdapter().verify(inputB.password, row.encoded_hash)).toBe(
      'matched',
    );
    expect(await new PasswordCodecAdapter().verify(inputA.password, row.encoded_hash)).toBe(
      'mismatch',
    );
    evidence.push({
      case: 'seeded-noClone',
      a: a.tenantId,
      b: b.tenantId,
      before,
      after: await fingerprint(a.tenantId),
    });
  });

  it('replays one durable result after an actual same-database child restart', async () => {
    const scenario = await fixture.platform.seed();
    const input = command();
    const first = await create(scenario, input);
    const before = await reservation(scenario, input.intentKey);
    const firstPid = fixture.events.at(-1)?.pid;
    await fixture.restart();
    expect(fixture.events.at(-1)?.pid).not.toBe(firstPid);
    expect(await create(scenario, input)).toEqual(first);
    expect(await reservation(scenario, input.intentKey)).toEqual(before);
    expect(await counts(first.tenantId)).toEqual(single);
    const ledger = await fixture.platform.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2',
      [fixture.platform.deploymentId, scenario.principalId],
    );
    expect(ledger.rows).toEqual([{ count: 1 }]);
    evidence.push({ case: 'restart-replay', first, ledger: before, events: [...fixture.events] });
  });

  it('rolls genuine post-owner SQL failure back and retries the reserved IDs', async () => {
    const scenario = await fixture.platform.seed();
    const input = command();
    await fixture.arm(scenario.principalId, 'owner-failure');
    const created = fixture.marker('owner-created');
    const response = await fixture.post(scenario, input);
    const marker = await created;
    expect(response.status).toBe(503);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(
      'DEPENDENCY_UNAVAILABLE',
    );
    const reserved = await reservation(scenario, input.intentKey);
    expect(reserved.state).toBe('reserved');
    expect(marker).toEqual({
      type: 'owner-created',
      tenantId: reserved.tenant_id,
      ownerId: reserved.owner_id,
    });
    expect(await counts(reserved.tenant_id)).toEqual(empty);
    expect(await create(scenario, input)).toEqual({
      operationId: reserved.id,
      tenantId: reserved.tenant_id,
      ownerId: reserved.owner_id,
      state: 'active',
    });
    expect(await counts(reserved.tenant_id)).toEqual(single);
    evidence.push({ case: 'post-owner-realSQL', marker, reserved, rollback: empty, retry: single });
  });

  it('observes a real rank5 lock denial before committed grant revoke rejects reserve', async () => {
    const scenario = await fixture.platform.seed();
    const input = command();
    await fixture.arm(scenario.principalId, 'barrier');
    const prepared = fixture.marker('prepared');
    const pending = fixture.post(scenario, input);
    await prepared;
    const key = platformPrincipalLock(scenario.principalId)[0];
    if (!key) throw new Error('Missing platform lock');
    const admin = fixture.platform.database.admin;
    await admin.query('BEGIN');
    try {
      await admin.query('SELECT pg_advisory_xact_lock($1,$2)', [key.first, key.second]);
      const blocked = fixture.marker('blocked', 800);
      await fixture.release();
      expect((await blocked).acquired).toBe(false);
      await admin.query(
        'UPDATE identity.platform_grants SET enabled=false,grant_revision=grant_revision+1 WHERE principal_id=$1',
        [scenario.principalId],
      );
      await admin.query('COMMIT');
    } finally {
      await admin.query('ROLLBACK');
    }
    const response = await pending;
    expect(response.status).toBe(401);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('SESSION_UNAVAILABLE');
    expect((await fixture.post(scenario, input)).status).toBe(401);
    const ledger = await admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2',
      [fixture.platform.deploymentId, scenario.principalId],
    );
    expect(ledger.rows).toEqual([{ count: 0 }]);
    evidence.push({
      case: 'grant-revoke-wins',
      principalId: scenario.principalId,
      lock: key,
      actualAcquired: false,
      ledgerCount: 0,
    });
  });

  it('returns historical provisioning outcome without reactivating a suspended workspace', async () => {
    const scenario = await fixture.platform.seed();
    const input = command();
    const first = await create(scenario, input);
    const admin = fixture.platform.database.admin;
    const current = await admin.query<{ revision: number }>(
      'SELECT lifecycle_revision::int AS revision FROM workspaces.workspaces WHERE id=$1',
      [first.tenantId],
    );
    const revision = z.number().parse(current.rows[0]?.revision);
    const suspended = await fixture.suspend(scenario, first.tenantId, revision);
    expect(suspended.status).toBe(200);
    await suspended.body?.cancel();
    const before = await admin.query<{ state: string; revision: number }>(
      'SELECT state,lifecycle_revision::int AS revision FROM workspaces.workspaces WHERE id=$1',
      [first.tenantId],
    );
    expect(before.rows).toEqual([{ state: 'suspended', revision: revision + 1 }]);
    expect(await create(scenario, input)).toEqual(first);
    const after = await admin.query(
      'SELECT state,lifecycle_revision::int AS revision FROM workspaces.workspaces WHERE id=$1',
      [first.tenantId],
    );
    expect(after.rows).toEqual(before.rows);
    expect(await counts(first.tenantId)).toEqual(single);
    evidence.push({
      case: 'suspended-replay',
      tenantId: first.tenantId,
      stored: after.rows,
      responseState: first.state,
    });
  });
});

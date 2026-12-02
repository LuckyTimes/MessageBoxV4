import { InitialAccountAccessWriter } from '../../src/modules/access/application/initial-account-access-writer.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CurrentAccessInitializationFacade } from '../../src/modules/access/application/current-access-initialization.facade.js';
import { InitialUserAccessWriter } from '../../src/modules/access/application/initial-user-access-writer.js';
import { DrizzleGroupGrantsRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-group-grants.repository.js';
import {
  CryptoAccessRecordIds,
  DrizzleGrantsStateRepository,
} from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';

import { CurrentMembershipCreation } from '../../src/modules/identity/application/membership-creation.js';
import { DrizzleMembershipCreationWriter } from '../../src/modules/identity/infrastructure/persistence/membership-creation.writer.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';

let fixture: AccessFixture;
let creation: CurrentMembershipCreation;
let initialization: CurrentAccessInitializationFacade;
const tenants: string[] = [];
beforeAll(async () => {
  fixture = await openAccessFixture();
  const { runner, database, facade, identity } = fixture.services;
  const ids = new CryptoAccessRecordIds();
  creation = new CurrentMembershipCreation(
    runner,
    identity,
    new PasswordCodecAdapter(),
    new DrizzleMembershipCreationWriter(database),
  );
  initialization = new CurrentAccessInitializationFacade(
    facade,
    creation,
    new InitialUserAccessWriter(
      new DrizzleGrantsStateRepository(runner, database, ids),
      new DrizzleGroupGrantsRepository(runner, database, ids),
      ids,
    ),
    new InitialAccountAccessWriter(
      facade,
      new DrizzleGrantsStateRepository(runner, database, ids),
      ids,
      runner,
    ),
  );
});
afterAll(async () => {
  await fixture.database.admin.query(
    'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.close();
});
async function seed(): Promise<AccessScenario> {
  const scenario = await fixture.seed({ role: 'tenant_admin' });
  tenants.push(scenario.tenantId);
  return scenario;
}
async function permission(scope: TransactionScope, proof: object) {
  const context = await fixture.services.facade.resolveCurrentContext(scope, {
    kind: 'local_cookie',
    proof,
  });
  return fixture.services.facade.authorizeAdministration(scope, context, {
    operation: 'membership_create',
    targetUserIds: [],
  });
}
function createMember(scope: TransactionScope) {
  return creation.createMembership(scope, {
    email: randomUUID() + '@example.test',
    name: 'Synthetic member',
    role: 'manager',
    password: 'synthetic-member-password',
  });
}
async function group(scenario: AccessScenario): Promise<string> {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
    [id, scenario.tenantId, 'Support'],
  );
  return id;
}
async function counts(tenantId: string) {
  const result = await fixture.database.admin.query<{
    users: number;
    policies: number;
    groups: number;
    intents: number;
    revision: number;
  }>(
    'SELECT (SELECT count(*)::int FROM identity.users WHERE tenant_id=$1) users, (SELECT count(*)::int FROM access.user_send_policies WHERE tenant_id=$1) policies, (SELECT count(*)::int FROM access.user_groups WHERE tenant_id=$1) groups, (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) intents, access_revision::int revision FROM access.authority_revisions WHERE tenant_id=$1',
    [tenantId],
  );
  return result.rows;
}
it('creates real Identity membership and selected-empty group access at version one with exactly one authority intent', async () => {
  const scenario = await seed();
  const groupId = await group(scenario);
  const result = await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const allowed = await permission(scope, proof);
    const created = await createMember(scope);
    return initialization.initializeMember(scope, allowed, {
      newMembershipProof: created.newMembershipProof,
      groupIds: [groupId],
      policy: { mode: 'selected', accountIds: [] },
    });
  });

  expect(result).toMatchObject({ configVersion: 1, accessRevision: 2 });
  const policy = await fixture.database.admin.query(
    'SELECT config_version,mode FROM access.user_send_policies WHERE tenant_id=$1 AND user_id=$2',
    [scenario.tenantId, result.userId],
  );
  expect(policy.rows).toEqual([{ config_version: '1', mode: 'selected' }]);
  expect(await counts(scenario.tenantId)).toMatchObject([{ groups: 1, intents: 1, revision: 2 }]);
});
it('initializes empty groups and inherit at the same initial version one', async () => {
  const scenario = await seed();
  const result = await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const allowed = await permission(scope, proof);
    const created = await createMember(scope);
    return initialization.initializeMember(scope, allowed, {
      newMembershipProof: created.newMembershipProof,
      groupIds: [],
      policy: { mode: 'inherit' },
    });
  });

  expect(result).toMatchObject({ configVersion: 1, accessRevision: 2 });
  expect(await counts(scenario.tenantId)).toMatchObject([{ groups: 0, intents: 1, revision: 2 }]);
});
it('rejects a forged new membership proof without any state changes', async () => {
  const scenario = await seed();
  const before = await counts(scenario.tenantId);
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) =>
      initialization.initializeMember(scope, await permission(scope, proof), {
        newMembershipProof: {},
        groupIds: [],
        policy: { mode: 'inherit' },
      }),
    ),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await counts(scenario.tenantId)).toEqual(before);
});
it('rolls back actual Identity creation when an initial group belongs to another tenant', async () => {
  const scenario = await seed();
  const groupId = await group(await seed());
  const before = await counts(scenario.tenantId);
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const allowed = await permission(scope, proof);
      const created = await createMember(scope);
      return initialization.initializeMember(scope, allowed, {
        newMembershipProof: created.newMembershipProof,
        groupIds: [groupId],
        policy: { mode: 'inherit' },
      });
    }),
  ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  expect(await counts(scenario.tenantId)).toEqual(before);
});
it('rejects nonempty selected account configuration until genuine account authority exists', async () => {
  const scenario = await seed();
  const before = await counts(scenario.tenantId);
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const allowed = await permission(scope, proof);
      const created = await createMember(scope);
      return initialization.initializeMember(scope, allowed, {
        newMembershipProof: created.newMembershipProof,
        groupIds: [],
        policy: { mode: 'selected', accountIds: [randomUUID()] },
      });
    }),
  ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  expect(await counts(scenario.tenantId)).toEqual(before);
});
it('rejects repeated initialization and rolls back both owning modules and the first authority intent', async () => {
  const scenario = await seed();
  const before = await counts(scenario.tenantId);
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const allowed = await permission(scope, proof);
      const created = await createMember(scope);
      const input = {
        newMembershipProof: created.newMembershipProof,
        groupIds: [],
        policy: { mode: 'inherit' as const },
      };
      await initialization.initializeMember(scope, allowed, input);
      return initialization.initializeMember(scope, allowed, input);
    }),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
  expect(await counts(scenario.tenantId)).toEqual(before);
});

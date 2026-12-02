import { InitialAccountAccessWriter } from '../../src/modules/access/application/initial-account-access-writer.js';
import { CreateMembershipUseCase } from '../../src/modules/administration/application/create-membership.use-case.js';
import { CurrentMembershipCreation } from '../../src/modules/identity/application/membership-creation.js';
import { DrizzleMembershipCreationWriter } from '../../src/modules/identity/infrastructure/persistence/membership-creation.writer.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { CurrentAccessInitializationFacade } from '../../src/modules/access/application/current-access-initialization.facade.js';
import { InitialUserAccessWriter } from '../../src/modules/access/application/initial-user-access-writer.js';
import { DrizzleGroupGrantsRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-group-grants.repository.js';
import {
  CryptoAccessRecordIds,
  DrizzleGrantsStateRepository,
} from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import { ManageMembershipUseCase } from '../../src/modules/administration/application/manage-membership.use-case.js';
import type { IdentityUpdate } from '../../src/modules/identity/index.js';

describe('Membership administration with actual current access authority', () => {
  let fixture: AccessFixture;
  let management: ManageMembershipUseCase;
  let creation: CreateMembershipUseCase;
  const createdTenants: string[] = [];
  beforeAll(async () => {
    fixture = await openAccessFixture();
    const { runner, database, identity, facade } = fixture.services;
    const ids = new CryptoAccessRecordIds();
    const memberships = new CurrentMembershipCreation(
      runner,
      identity,
      new PasswordCodecAdapter(),
      new DrizzleMembershipCreationWriter(database),
    );
    creation = new CreateMembershipUseCase(
      runner,
      facade,
      memberships,
      new CurrentAccessInitializationFacade(
        facade,
        memberships,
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
      ),
    );

    management = new ManageMembershipUseCase(
      fixture.services.runner,
      fixture.services.facade,
      fixture.services.identity,
    );
  });
  afterAll(async () => {
    await fixture.database.admin.query(
      'DELETE FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])',
      [createdTenants],
    );
    await fixture.close();
  });
  function update(scenario: AccessScenario, input: Partial<IdentityUpdate> = {}) {
    return fixture.run(scenario, 'exclusive', (scope, proof) =>
      management.execute(scope, proof, {
        userId: scenario.targetId,
        expectedConfigVersion: 1n,
        patch: { name: 'Updated synthetic member' },
        ...input,
      }),
    );
  }
  async function intentCount(scenario: AccessScenario): Promise<number> {
    const result = await fixture.database.admin.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM identity.change_intents WHERE tenant_id=$1',
      [scenario.tenantId],
    );
    return Number(result.rows[0]?.count);
  }
  it('updates an existing member using a current owner session and appends one intent', async () => {
    const scenario = await fixture.seed();
    const member = await update(scenario);
    expect(member.name).toBe('Updated synthetic member');
    expect(member.configVersion).toBe(2n);
    expect(await intentCount(scenario)).toBe(1);
  });
  it('denies a manager without changing the target or journal', async () => {
    const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
    await expect(update(scenario)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    expect(await intentCount(scenario)).toBe(0);
  });
  it('denies a nonowner administrator editing an owner', async () => {
    const scenario = await fixture.seed({ actorOwner: false, targetOwner: true });
    await expect(update(scenario)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
  it('denies owner grant escalation by a nonowner administrator', async () => {
    const scenario = await fixture.seed({ actorOwner: false, targetOwner: false });
    await expect(update(scenario, { patch: { hasOwnerGrant: true } })).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
  it('retains last eligible owner under the registered exclusive fence', async () => {
    const scenario = await fixture.seed({ actorOwner: true, targetOwner: false });
    await expect(
      update(scenario, { userId: scenario.actorId, patch: { userEnabled: false } }),
    ).rejects.toMatchObject({ code: 'LAST_OWNER' });
    expect(await intentCount(scenario)).toBe(0);
  });
  it('rejects stale config version and cross-tenant target IDs', async () => {
    const scenario = await fixture.seed();
    await expect(update(scenario, { expectedConfigVersion: 9n })).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
    const other = await fixture.seed();
    await expect(update(scenario, { userId: other.targetId })).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    expect(await intentCount(scenario)).toBe(0);
  });
  it('rejects a forged authentication object even inside a valid transaction', async () => {
    const scenario = await fixture.seed();
    await expect(
      fixture.run(scenario, 'exclusive', (scope) =>
        management.execute(
          scope,
          {},
          {
            userId: scenario.targetId,
            expectedConfigVersion: 1n,
            patch: { name: 'Forged' },
          },
        ),
      ),
    ).rejects.toThrow();
    expect(await intentCount(scenario)).toBe(0);
  });
  it('refuses mutation when the workspace is suspended', async () => {
    const scenario = await fixture.seed();
    await fixture.database.admin.query(
      "UPDATE workspaces.workspaces SET state='suspended' WHERE id=$1",
      [scenario.tenantId],
    );
    await expect(update(scenario)).rejects.toThrow();
    expect(await intentCount(scenario)).toBe(0);
  });
  it('changes another user password with credential and authentication revisions atomically', async () => {
    const scenario = await fixture.seed();
    const changed = await update(scenario, { patch: {}, password: 'updated-synthetic-password' });
    expect(changed.credentialRevision).toBe(2n);
    expect(changed.authRevision).toBe(2n);
    expect(await intentCount(scenario)).toBe(1);
  });
  it('rolls back self credential revocation until the closed terminal bridge exists', async () => {
    const scenario = await fixture.seed();
    await expect(
      update(scenario, {
        userId: scenario.actorId,
        patch: {},
        password: 'updated-self-synthetic-password',
      }),
    ).rejects.toThrow();
    expect(await intentCount(scenario)).toBe(0);
    const member = await fixture.run(scenario, 'shared', (scope) =>
      fixture.services.identity.findMembership(scope, { userId: scenario.actorId }),
    );
    expect(member?.credentialRevision).toBe(1n);
  });
  it('rolls back a staged mutation and intent on caller failure', async () => {
    const scenario = await fixture.seed();
    await expect(
      fixture.run(scenario, 'exclusive', async (scope, proof) => {
        await management.execute(scope, proof, {
          userId: scenario.targetId,
          expectedConfigVersion: 1n,
          patch: { name: 'Rolled back' },
        });
        throw new Error('synthetic caller fault');
      }),
    ).rejects.toThrow('synthetic caller fault');
    expect(await intentCount(scenario)).toBe(0);
  });
  function create(scenario: AccessScenario, email = 'new-synthetic@example.test') {
    createdTenants.push(scenario.tenantId);
    return fixture.run(scenario, 'exclusive', (scope, proof) =>
      creation.execute(scope, proof, {
        email,
        name: 'New synthetic member',
        role: 'manager',
        password: 'synthetic-new-password',
        groupIds: [],
        policy: { mode: 'selected', accountIds: [] },
      }),
    );
  }
  it('creates a member through actual administration permission and initializes selected empty', async () => {
    const scenario = await fixture.seed();
    const result = await create(scenario);
    expect(result.membership.role).toBe('manager');
    expect(result.membership.hasOwnerGrant).toBe(false);
    expect(result.access.userId).toBe(result.membership.userId);
    expect(result.access.configVersion).toBe(1);
    expect(await intentCount(scenario)).toBe(1);
  });
  it('denies manager creation without appending identity intent', async () => {
    const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
    await expect(create(scenario)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    expect(await intentCount(scenario)).toBe(0);
  });
  it('rejects duplicate normalized email without a second membership or intent', async () => {
    const scenario = await fixture.seed();
    await create(scenario);
    await expect(create(scenario, 'NEW-SYNTHETIC@example.test')).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
    expect(await intentCount(scenario)).toBe(1);
  });
  it('rejects creation email outside the exact native policy before any insert', async () => {
    const scenario = await fixture.seed();
    await expect(create(scenario, 'é@example.test')).rejects.toMatchObject({ kind: 'validation' });
    expect(await intentCount(scenario)).toBe(0);
  });
});

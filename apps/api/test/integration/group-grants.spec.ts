import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SendPolicy } from '../../src/modules/access/domain/groups-policy.js';
import { openAccessGrantsFixture } from '../fixtures/access-grants.js';
import type { AccessGrantsFixture } from '../fixtures/access-grants.js';

describe('Complete Access group deltas on generated PostgreSQL schema', () => {
  let fixture: AccessGrantsFixture;
  beforeAll(async () => {
    fixture = await openAccessGrantsFixture('mb4-028-group-grants');
  });
  afterAll(async () => {
    await fixture.close();
  });

  it('changes a user group set and prunes selection atomically without changing selected mode', async () => {
    await fixture.seed('user');
    await fixture.database.runner.run(fixture.request('user'), async (scope) => {
      await fixture.grants.stageUserGroups(scope, {
        userId: fixture.id('user-user-one'),
        expectedVersion: 1,
        groupIds: [fixture.id('user-group-one')],
        policy: fixture.selected(),
      });
      await fixture.initialize.finalizeAuthorityChange(scope, {
        expectedRevision: 2,
        eventId: fixture.id('user-changed'),
      });
    });
    const result = await fixture.database.runner.run(fixture.request('user', 'shared'), (scope) =>
      fixture.facts.find(scope, { userId: fixture.id('user-user-one'), accountIds: [] }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 2,
        accessRevision: 3,
        userGroupIds: [fixture.id('user-group-one')],
        sendPolicy: { mode: 'selected', accountIds: [] },
      },
    });
  });

  it('rejects a foreign group without partial assignments or version changes', async () => {
    await fixture.seed('foreign-a');
    await fixture.seed('foreign-b');
    await expect(
      fixture.database.runner.run(fixture.request('foreign-a'), (scope) =>
        fixture.grants.stageUserGroups(scope, {
          userId: fixture.id('foreign-a-user-one'),
          expectedVersion: 1,
          groupIds: [fixture.id('foreign-a-group-one'), fixture.id('foreign-b-group-one')],
          policy: fixture.selected(),
        }),
      ),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    const result = await fixture.database.runner.run(
      fixture.request('foreign-a', 'shared'),
      (scope) =>
        fixture.facts.find(scope, { userId: fixture.id('foreign-a-user-one'), accountIds: [] }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        accessRevision: 2,
        userGroupIds: [],
        sendPolicy: { mode: 'selected', accountIds: [fixture.id('foreign-a-account')] },
      },
    });
  });

  it('rejects a stale user version before staging any group or policy delta', async () => {
    await fixture.seed('stale');
    await expect(
      fixture.database.runner.run(fixture.request('stale'), (scope) =>
        fixture.grants.stageUserGroups(scope, {
          userId: fixture.id('stale-user-one'),
          expectedVersion: 7,
          groupIds: [fixture.id('stale-group-one')],
          policy: fixture.selected(),
        }),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const version = await fixture.database.runner.run(fixture.request('stale', 'shared'), (scope) =>
      fixture.initialize.findUserConfig(scope, fixture.id('stale-user-one')),
    );

    expect(version).toBe(1);
  });

  it('rejects account replacement when any affected selected user is omitted', async () => {
    await fixture.seed('coverage');
    await expect(
      fixture.database.runner.run(fixture.request('coverage'), (scope) =>
        fixture.grants.stageAccountGroups(scope, {
          accountId: fixture.id('coverage-account'),
          expectedVersion: 1,
          groupIds: [fixture.id('coverage-group-one')],
          users: [
            {
              userId: fixture.id('coverage-user-one'),
              expectedVersion: 1,
              policy: fixture.selected(),
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    const result = await fixture.database.runner.run(
      fixture.request('coverage', 'shared'),
      (scope) =>
        fixture.facts.find(scope, {
          userId: fixture.id('coverage-user-one'),
          accountIds: [fixture.id('coverage-account')],
        }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        accessRevision: 2,
        accountGroups: [
          { accountId: fixture.id('coverage-account'), configVersion: 1, groupIds: [] },
        ],
      },
    });
  });

  it('applies a complete account plan and bumps only users whose selection was pruned', async () => {
    await fixture.seed('account');
    await fixture.database.runner.run(fixture.request('account'), async (scope) => {
      await fixture.grants.stageAccountGroups(scope, {
        accountId: fixture.id('account-account'),
        expectedVersion: 1,
        groupIds: [fixture.id('account-group-one')],
        users: [
          {
            userId: fixture.id('account-user-one'),
            expectedVersion: 1,
            policy: fixture.selected(),
          },
          {
            userId: fixture.id('account-user-two'),
            expectedVersion: 1,
            policy: fixture.selected(fixture.id('account-account')),
          },
        ],
      });
      await fixture.initialize.finalizeAuthorityChange(scope, {
        expectedRevision: 2,
        eventId: fixture.id('account-changed'),
      });
    });
    const first = await fixture.database.runner.run(fixture.request('account', 'shared'), (scope) =>
      fixture.facts.find(scope, {
        userId: fixture.id('account-user-one'),
        accountIds: [fixture.id('account-account')],
      }),
    );
    const second = await fixture.database.runner.run(
      fixture.request('account', 'shared'),
      (scope) =>
        fixture.facts.find(scope, { userId: fixture.id('account-user-two'), accountIds: [] }),
    );

    expect(first).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 2,
        accessRevision: 3,
        sendPolicy: { mode: 'selected', accountIds: [] },
        accountGroups: [
          {
            accountId: fixture.id('account-account'),
            configVersion: 2,
            groupIds: [fixture.id('account-group-one')],
          },
        ],
      },
    });
    expect(second).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        sendPolicy: { mode: 'selected', accountIds: [fixture.id('account-account')] },
      },
    });
  });

  it('rejects an implicit switch from selected to inherit during group replacement', async () => {
    await fixture.seed('mode');
    await expect(
      fixture.database.runner.run(fixture.request('mode'), (scope) =>
        fixture.grants.stageUserGroups(scope, {
          userId: fixture.id('mode-user-one'),
          expectedVersion: 1,
          groupIds: [fixture.id('mode-group-one')],
          policy: SendPolicy.create({ mode: 'inherit' }, []),
        }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('rolls back a complete staged account plan if final authority CAS fails', async () => {
    await fixture.seed('rollback');
    await expect(
      fixture.database.runner.run(fixture.request('rollback'), async (scope) => {
        await fixture.grants.stageAccountGroups(scope, {
          accountId: fixture.id('rollback-account'),
          expectedVersion: 1,
          groupIds: [fixture.id('rollback-group-one')],
          users: [
            {
              userId: fixture.id('rollback-user-one'),
              expectedVersion: 1,
              policy: fixture.selected(),
            },
            {
              userId: fixture.id('rollback-user-two'),
              expectedVersion: 1,
              policy: fixture.selected(),
            },
          ],
        });
        await fixture.initialize.finalizeAuthorityChange(scope, {
          expectedRevision: 99,
          eventId: fixture.id('rollback-changed'),
        });
      }),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const result = await fixture.database.runner.run(
      fixture.request('rollback', 'shared'),
      (scope) =>
        fixture.facts.find(scope, {
          userId: fixture.id('rollback-user-one'),
          accountIds: [fixture.id('rollback-account')],
        }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        accessRevision: 2,
        sendPolicy: { mode: 'selected', accountIds: [fixture.id('rollback-account')] },
        accountGroups: [
          { accountId: fixture.id('rollback-account'), configVersion: 1, groupIds: [] },
        ],
      },
    });
  });
});

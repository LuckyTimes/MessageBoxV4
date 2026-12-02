import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SendPolicy } from '../../src/modules/access/domain/groups-policy.js';
import { openAccessGrantsFixture } from '../fixtures/access-grants.js';
import type { AccessGrantsFixture } from '../fixtures/access-grants.js';

describe('Explicit send-policy storage on generated PostgreSQL schema', () => {
  let fixture: AccessGrantsFixture;
  beforeAll(async () => {
    fixture = await openAccessGrantsFixture('mb4-028-send-policy');
  });
  afterAll(async () => {
    await fixture.close();
  });

  it('distinguishes inherit from selected-empty through explicit versioned changes', async () => {
    await fixture.seed('send-mode');
    await fixture.database.runner.run(fixture.request('send-mode'), async (scope) => {
      await fixture.initialize.stageUserSendPolicy(scope, {
        userId: fixture.id('send-mode-user-one'),
        expectedVersion: 1,
        policy: SendPolicy.create({ mode: 'inherit' }, []),
      });
      await fixture.initialize.finalizeAuthorityChange(scope, {
        expectedRevision: 2,
        eventId: fixture.id('send-inherit'),
      });
    });
    const inherited = await fixture.database.runner.run(
      fixture.request('send-mode', 'shared'),
      (scope) =>
        fixture.facts.find(scope, { userId: fixture.id('send-mode-user-one'), accountIds: [] }),
    );
    await fixture.database.runner.run(fixture.request('send-mode'), async (scope) => {
      await fixture.initialize.stageUserSendPolicy(scope, {
        userId: fixture.id('send-mode-user-one'),
        expectedVersion: 2,
        policy: fixture.selected(),
      });
      await fixture.initialize.finalizeAuthorityChange(scope, {
        expectedRevision: 3,
        eventId: fixture.id('send-empty'),
      });
    });
    const selected = await fixture.database.runner.run(
      fixture.request('send-mode', 'shared'),
      (scope) =>
        fixture.facts.find(scope, { userId: fixture.id('send-mode-user-one'), accountIds: [] }),
    );

    expect(inherited).toMatchObject({
      status: 'found',
      facts: { configVersion: 2, accessRevision: 3, sendPolicy: { mode: 'inherit' } },
    });
    expect(selected).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 3,
        accessRevision: 4,
        sendPolicy: { mode: 'selected', accountIds: [] },
      },
    });
  });

  it('rejects the entire selected set when one account state belongs to another tenant', async () => {
    await fixture.seed('send-a');
    await fixture.seed('send-b');
    await expect(
      fixture.database.runner.run(fixture.request('send-a'), (scope) =>
        fixture.initialize.stageUserSendPolicy(scope, {
          userId: fixture.id('send-a-user-one'),
          expectedVersion: 1,
          policy: fixture.selected(fixture.id('send-a-account'), fixture.id('send-b-account')),
        }),
      ),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    const result = await fixture.database.runner.run(fixture.request('send-a', 'shared'), (scope) =>
      fixture.facts.find(scope, { userId: fixture.id('send-a-user-one'), accountIds: [] }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        accessRevision: 2,
        sendPolicy: { mode: 'selected', accountIds: [fixture.id('send-a-account')] },
      },
    });
  });

  it('validates expected version before returning a no-op for an identical policy', async () => {
    await fixture.seed('send-noop');
    const changed = await fixture.database.runner.run(fixture.request('send-noop'), (scope) =>
      fixture.initialize.stageUserSendPolicy(scope, {
        userId: fixture.id('send-noop-user-one'),
        expectedVersion: 1,
        policy: fixture.selected(fixture.id('send-noop-account')),
      }),
    );
    await expect(
      fixture.database.runner.run(fixture.request('send-noop'), (scope) =>
        fixture.initialize.stageUserSendPolicy(scope, {
          userId: fixture.id('send-noop-user-one'),
          expectedVersion: 0,
          policy: fixture.selected(fixture.id('send-noop-account')),
        }),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const result = await fixture.database.runner.run(
      fixture.request('send-noop', 'shared'),
      (scope) =>
        fixture.facts.find(scope, { userId: fixture.id('send-noop-user-one'), accountIds: [] }),
    );

    expect(changed).toBe(false);
    expect(result).toMatchObject({
      status: 'found',
      facts: { configVersion: 1, accessRevision: 2 },
    });
  });

  it('rolls back a staged policy when the workflow finalizer fails', async () => {
    await fixture.seed('send-rollback');
    await expect(
      fixture.database.runner.run(fixture.request('send-rollback'), async (scope) => {
        await fixture.initialize.stageUserSendPolicy(scope, {
          userId: fixture.id('send-rollback-user-one'),
          expectedVersion: 1,
          policy: fixture.selected(),
        });
        await fixture.initialize.finalizeAuthorityChange(scope, {
          expectedRevision: 99,
          eventId: fixture.id('send-rollback-event'),
        });
      }),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    const result = await fixture.database.runner.run(
      fixture.request('send-rollback', 'shared'),
      (scope) =>
        fixture.facts.find(scope, { userId: fixture.id('send-rollback-user-one'), accountIds: [] }),
    );

    expect(result).toMatchObject({
      status: 'found',
      facts: {
        configVersion: 1,
        accessRevision: 2,
        sendPolicy: { mode: 'selected', accountIds: [fixture.id('send-rollback-account')] },
      },
    });
  });
});

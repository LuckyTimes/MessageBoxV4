import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
let fixture: AccessFixture;
beforeAll(async () => {
  fixture = await openAccessFixture();
});
afterAll(async () => {
  await fixture.close();
});
it.each([true, false])(
  'allows membership_list with a shared fence for admin owner=%s',
  async (actorOwner) => {
    const scenario = await fixture.seed({ actorOwner });
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'membership_list',
        targetUserIds: [],
      });
      const facts = await fixture.services.facade.revalidateAdministration(scope, permission);
      expect(facts).toMatchObject({
        operation: 'membership_list',
        tenantId: scenario.tenantId,
        actorUserId: scenario.actorId,
        targets: [],
      });
      expect(Object.keys(permission)).toEqual([]);
      await expect(
        fixture.services.facade.authorizeAdministration(scope, context, {
          operation: 'membership_create',
          targetUserIds: [],
        }),
      ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    });
  },
);

it.each(['manager', 'supervisor'])('denies membership_list for current %s role', async (role) => {
  const scenario = await fixture.seed({ actorOwner: false });
  await fixture.database.admin.query('UPDATE identity.memberships SET role=$1 WHERE id=$2', [
    role,
    scenario.membershipId,
  ]);
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'membership_list',
        targetUserIds: [],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});

it.each(['membership_export', 'toString', '__proto__'])(
  'rejects directory targets and unknown operation %s',
  async (operation) => {
    const scenario = await fixture.seed();
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      await expect(
        fixture.services.facade.authorizeAdministration(scope, context, {
          operation: 'membership_list',
          targetUserIds: [scenario.targetId],
        }),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
      await expect(
        Reflect.apply(fixture.services.facade.authorizeAdministration, fixture.services.facade, [
          scope,
          context,
          { operation, targetUserIds: [] },
        ]),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    });
  },
);

it('binds directory permissions to the genuine live scope and context', async () => {
  const scenario = await fixture.seed();
  const saved = await fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
      operation: 'membership_list',
      targetUserIds: [],
    });
    await expect(
      fixture.services.facade.revalidateAdministration(scope, { ...permission }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      fixture.services.facade.revalidateAdministration({ ...scope }, permission),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      fixture.services.facade.authorizeAdministration(
        scope,
        { ...context },
        { operation: 'membership_list', targetUserIds: [] },
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    return { scope, permission };
  });
  await expect(
    fixture.services.facade.revalidateAdministration(saved.scope, saved.permission),
  ).rejects.toBeInstanceOf(Error);
  const foreign = await fixture.seed();
  await fixture.run(foreign, 'shared', async (scope) => {
    await expect(
      fixture.services.facade.revalidateAdministration(scope, saved.permission),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});

it.each([
  [
    "UPDATE identity.memberships SET role='manager' WHERE tenant_id=$1 AND has_owner_grant=false",
    'ACCESS_DENIED',
  ],
  [
    'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND has_owner_grant=false',
    'SESSION_UNAVAILABLE',
  ],
  [
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
    'SESSION_UNAVAILABLE',
  ],
  [
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1",
    'RESOURCE_UNAVAILABLE',
  ],
])(
  'revalidates directory permission after awaited current authority change: %s',
  async (sql, code) => {
    const scenario = await fixture.seed({ actorOwner: false });
    await expect(
      fixture.run(scenario, 'shared', async (scope, proof) => {
        const context = await fixture.services.facade.resolveCurrentContext(scope, {
          kind: 'local_cookie',
          proof,
        });
        const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
          operation: 'membership_list',
          targetUserIds: [],
        });
        await fixture.database.admin.query(sql, [scenario.tenantId]);
        await fixture.services.facade.revalidateAdministration(scope, permission);
        expect.fail('Revoked directory permission was accepted');
      }),
    ).rejects.toMatchObject({ code });
  },
);

it('does not grant directory authority through platform purpose or protected owner mutation', async () => {
  const scenario = await fixture.seed({ actorOwner: false, targetOwner: true });
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    await expect(
      fixture.services.facade.resolveCurrentContext(scope, { kind: 'platform', proof }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    await fixture.services.facade.authorizeAdministration(scope, context, {
      operation: 'membership_list',
      targetUserIds: [],
    });
    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'membership_update',
        targetUserIds: [scenario.targetId],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});

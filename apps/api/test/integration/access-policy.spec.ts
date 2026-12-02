import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import type { TransactionScope } from '#platform/database/transaction-scope';

let fixture: AccessFixture;
beforeAll(async () => {
  fixture = await openAccessFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('admits actual current local admin with selected-empty without granting send permission', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
      operation: 'group_create',
      targetUserIds: [],
    });
    const facts = await fixture.services.facade.revalidateAdministration(scope, permission);

    expect(facts.actorUserId).toBe(scenario.actorId);
    expect(facts.accessRevision).toBe(1);
    expect(facts.operation).toBe('group_create');
    expect(Object.keys(permission)).toEqual([]);
  });
});
it('allows group listing with shared fence but rejects write permission on that fence', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
      operation: 'group_list',
      targetUserIds: [],
    });

    expect(
      (await fixture.services.facade.revalidateAdministration(scope, permission)).operation,
    ).toBe('group_list');
    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'group_rename',
        targetUserIds: [],
      }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });
});
it('denies a valid manager session administrative authority', async () => {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });

    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'group_create',
        targetUserIds: [],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('denies reconstructed context and permission objects', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope) => {
    await expect(
      fixture.services.facade.authorizeAdministration(
        scope,
        { tenantId: scenario.tenantId, role: 'tenant_admin' },
        { operation: 'group_create', targetUserIds: [] },
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(fixture.services.facade.revalidateAdministration(scope, {})).rejects.toMatchObject(
      { code: 'ACCESS_DENIED' },
    );
  });
});
it('does not promote a reconstructed Identity proof into an Access context', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope) => {
    await expect(
      fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof: { tenantId: scenario.tenantId, actorId: scenario.actorId },
      }),
    ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
  });
});
it('does not fall back from integration purpose to a valid local cookie proof', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    await expect(
      fixture.services.facade.resolveCurrentContext(scope, { kind: 'dialog_iframe', proof }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    await expect(
      fixture.services.facade.resolveCurrentContext(scope, { kind: 'full_iframe', proof }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });
});
it('rejects exact context and token replay in a new scope', async () => {
  const scenario = await fixture.seed();
  const saved = await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
      operation: 'group_create',
      targetUserIds: [],
    });
    return { context, permission, scope };
  });

  await expect(
    fixture.services.facade.revalidateAdministration(saved.scope, saved.permission),
  ).rejects.toBeInstanceOf(Error);
  await fixture.run(scenario, 'exclusive', async (scope) => {
    await expect(
      fixture.services.facade.authorizeAdministration(scope, saved.context, {
        operation: 'group_create',
        targetUserIds: [],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      fixture.services.facade.revalidateAdministration(scope, saved.permission),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('rejects a copied scope even while its original is alive', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const copy: TransactionScope = { ...scope };

    await expect(
      fixture.services.facade.resolveCurrentContext(copy, { kind: 'local_cookie', proof }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });
});
it('protects owner targets from a nonowner tenant administrator', async () => {
  const scenario = await fixture.seed({ actorOwner: false, targetOwner: true });
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });

    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'user_groups_replace',
        targetUserIds: [scenario.targetId],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('returns only exact current target facts to a permitted owner operation', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
      operation: 'user_send_policy_set',
      targetUserIds: [scenario.targetId],
    });

    expect(
      (await fixture.services.facade.revalidateAdministration(scope, permission)).targets,
    ).toEqual([{ userId: scenario.targetId, hasOwnerGrant: true, configVersion: 1n }]);
  });
});
it('denies a foreign-tenant target under a valid owner context', async () => {
  const scenario = await fixture.seed();
  const foreign = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });

    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'user_groups_replace',
        targetUserIds: [foreign.targetId],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('rejects inappropriate target cardinality without widening the requested operation', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });

    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'group_create',
        targetUserIds: [scenario.targetId],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'user_groups_replace',
        targetUserIds: [],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('does not treat an absent actor access policy as inherited permission', async () => {
  const scenario = await fixture.seed();
  await fixture.database.admin.query('DELETE FROM access.user_send_policies WHERE tenant_id=$1', [
    scenario.tenantId,
  ]);
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });

    await expect(
      fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'group_create',
        targetUserIds: [],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('revalidates current membership after an authority mutation in the same transaction', async () => {
  const scenario = await fixture.seed();
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'group_create',
        targetUserIds: [],
      });
      await fixture.services.identity.updateMembership(scope, {
        userId: scenario.actorId,
        expectedConfigVersion: 1n,
        patch: { membershipEnabled: false },
      });
      await fixture.services.facade.revalidateAdministration(scope, permission);
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});
it('revalidates workspace lifecycle before consuming an earlier permission', async () => {
  const scenario = await fixture.seed();
  await expect(
    fixture.run(scenario, 'exclusive', async (scope, proof) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const permission = await fixture.services.facade.authorizeAdministration(scope, context, {
        operation: 'group_create',
        targetUserIds: [],
      });
      await fixture.database.admin.query(
        "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1",
        [scenario.tenantId],
      );
      await fixture.services.facade.revalidateAdministration(scope, permission);
    }),
  ).rejects.toBeInstanceOf(Error);
});

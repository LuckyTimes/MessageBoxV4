import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AccessAdministrationRequest as AdminRequest } from '../../src/modules/access/application/access-policy.js';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
let fixture: AccessFixture;
beforeAll(async () => {
  fixture = await openAccessFixture();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => fixture.close());
const authorize = (scope: TransactionScope, current: unknown, request: AdminRequest) =>
  fixture.services.facade.authorizeAdministration(scope, current, request);
const query = (sql: string, ...values: unknown[]) => fixture.database.admin.query(sql, values);
const context = (scope: TransactionScope, proof: object) =>
  fixture.services.facade.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
async function read(scope: TransactionScope, proof: object, targetUserIds: readonly string[]) {
  return authorize(scope, await context(scope, proof), {
    operation: 'user_group_policy_read',
    targetUserIds,
  });
}
const revalidate = (scope: TransactionScope, permission: unknown) =>
  fixture.services.facade.revalidateAdministration(scope, permission);
const denied = (result: Promise<unknown>, code = 'ACCESS_DENIED') =>
  expect(result).rejects.toMatchObject({ code });
it.each([
  [false, true],
  [true, true],
  [false, false],
  [true, false],
])(
  'allows shared read with actor owner=%s and target owner=%s, including selected-empty actor',
  async (actorOwner, targetOwner) => {
    const scenario = await fixture.seed({ actorOwner, targetOwner });
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      const permission = await read(scope, proof, [scenario.targetId]);
      const facts = await revalidate(scope, permission);
      expect(facts).toMatchObject({
        operation: 'user_group_policy_read',
        tenantId: scenario.tenantId,
        actorUserId: scenario.actorId,
        accessRevision: 1,
        configVersion: 1,
        targets: [{ userId: scenario.targetId, hasOwnerGrant: targetOwner, configVersion: 1n }],
      });
      expect(Object.keys(permission)).toEqual([]);
      expect(
        Object.keys(facts.targets[0] ?? {})
          .sort()
          .join(','),
      ).toBe('configVersion,hasOwnerGrant,userId');
      expect(Object.isFrozen(facts.targets)).toBe(true);
    });
  },
);
it('reads the exact self target under a stronger exclusive fence', async () => {
  const scenario = await fixture.seed({ actorOwner: false });
  await fixture.run(scenario, 'exclusive', async (scope, proof) => {
    const permission = await read(scope, proof, [scenario.actorId]);
    expect((await revalidate(scope, permission)).targets).toEqual([
      { userId: scenario.actorId, hasOwnerGrant: false, configVersion: 1n },
    ]);
  });
});
it.each([
  ['user', 'UPDATE identity.users SET enabled=false WHERE id=$1'],
  ['membership', 'UPDATE identity.memberships SET enabled=false WHERE user_id=$1'],
])('allows inspection of a disabled target %s', async (_kind, sql) => {
  const scenario = await fixture.seed({ actorOwner: false });
  await query(sql, scenario.targetId);
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const permission = await read(scope, proof, [scenario.targetId]);
    expect((await revalidate(scope, permission)).targets[0]?.userId).toBe(scenario.targetId);
  });
});
it.each(['manager', 'supervisor'])('denies current %s even with a valid session', async (role) => {
  const scenario = await fixture.seed({ actorOwner: false });
  await query('UPDATE identity.memberships SET role=$1 WHERE id=$2', role, scenario.membershipId);
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    await denied(read(scope, proof, [scenario.targetId]));
  });
});
it.each(['platform', 'full_iframe', 'dialog_iframe'] as const)(
  'does not turn valid cookie proof into %s read authority',
  async (kind) => {
    const scenario = await fixture.seed();
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      await expect(
        fixture.services.facade.resolveCurrentContext(scope, { kind, proof }),
      ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    });
  },
);
it.each(['zero', 'two', 'empty', 'foreign', 'missing'] as const)(
  'denies %s targets without disclosing target metadata',
  async (kind) => {
    const scenario = await fixture.seed();
    const foreign = await fixture.seed();
    const ids = {
      zero: [],
      two: [scenario.targetId, scenario.actorId],
      empty: [''],
      foreign: [foreign.targetId],
      missing: [randomUUID()],
    };
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      await denied(read(scope, proof, ids[kind]));
    });
  },
);
it('binds read context and permission to the genuine live scope, never copied or foreign objects', async () => {
  const scenario = await fixture.seed();
  const saved = await fixture.run(scenario, 'shared', async (scope, proof) => {
    const current = await context(scope, proof);
    const request: AdminRequest = {
      operation: 'user_group_policy_read',
      targetUserIds: [scenario.targetId],
    };
    const permission = await authorize(scope, current, request);
    await denied(revalidate(scope, { ...permission }));
    await denied(revalidate({ ...scope }, permission));
    await denied(authorize(scope, { ...current }, request));
    return { scope, permission };
  });
  await expect(revalidate(saved.scope, saved.permission)).rejects.toBeInstanceOf(Error);
  const foreign = await fixture.seed();
  await fixture.run(foreign, 'shared', async (scope) => {
    await denied(revalidate(scope, saved.permission));
  });
});
it('snapshots operation and target array before the first awaited owner lookup', async () => {
  const scenario = await fixture.seed({ actorOwner: false });
  const foreign = await fixture.seed();
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const current = await context(scope, proof);
    const request: {
      operation: AdminRequest['operation'];
      targetUserIds: string[];
    } = {
      operation: 'user_group_policy_read',
      targetUserIds: [scenario.targetId],
    };
    const pending = authorize(scope, current, request);
    request.targetUserIds[0] = foreign.targetId;
    request.operation = 'membership_update';
    const permission = await pending;
    const facts = await revalidate(scope, permission);
    expect(facts.operation).toBe('user_group_policy_read');
    expect(facts.targets[0]?.userId).toBe(scenario.targetId);
  });
});
it.each(['user_groups_replace', 'user_send_policy_set', 'membership_update'] as const)(
  'keeps %s exclusive and protected-owner write gates after a readonly owner inspection',
  async (operation) => {
    const scenario = await fixture.seed({ actorOwner: false, targetOwner: true });
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      const permission = await read(scope, proof, [scenario.targetId]);
      expect((await revalidate(scope, permission)).operation).toBe('user_group_policy_read');
      await expect(
        authorize(scope, await context(scope, proof), {
          operation,
          targetUserIds: [scenario.targetId],
        }),
      ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    });
    await fixture.run(scenario, 'exclusive', async (scope, proof) => {
      await expect(
        authorize(scope, await context(scope, proof), {
          operation,
          targetUserIds: [scenario.targetId],
        }),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    });
  },
);
it.each(['user_policy_export', 'toString', '__proto__'])(
  'denies unregistered operation %s',
  async (operation) => {
    const scenario = await fixture.seed();
    await fixture.run(scenario, 'shared', async (scope, proof) => {
      const request = { operation, targetUserIds: [scenario.targetId] };
      await expect(
        Reflect.apply(authorize, undefined, [scope, await context(scope, proof), request]),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    });
  },
);
// Administrative SQL below deliberately injects faults outside the common fence.
it('returns freshly revalidated target bigint and distinct current Access versions after awaited I/O', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const permission = await read(scope, proof, [scenario.targetId]);
    await query(
      'UPDATE identity.memberships SET config_version=2 WHERE tenant_id=$1 AND user_id=$2',
      scenario.tenantId,
      scenario.targetId,
    );
    await query(
      'UPDATE access.authority_revisions SET access_revision=2 WHERE tenant_id=$1',
      scenario.tenantId,
    );
    await query(
      'UPDATE access.user_send_policies SET config_version=3 WHERE tenant_id=$1',
      scenario.tenantId,
    );
    const facts = await revalidate(scope, permission);
    expect(facts.targets[0]?.configVersion).toBe(2n);
    expect(facts.accessRevision).toBe(2);
    expect(facts.configVersion).toBe(3);
  });
});
it('denies a target removed after the read permission was issued', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    const permission = await read(scope, proof, [scenario.targetId]);
    await query(
      'DELETE FROM identity.memberships WHERE tenant_id=$1 AND user_id=$2',
      scenario.tenantId,
      scenario.targetId,
    );
    await denied(revalidate(scope, permission));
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
  ['UPDATE identity.users SET enabled=false WHERE tenant_id=$1', 'SESSION_UNAVAILABLE'],
  [
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
    'SESSION_UNAVAILABLE',
  ],
  [
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1",
    'RESOURCE_UNAVAILABLE',
  ],
])('rejects stale read after authority fault %s', async (sql, code) => {
  const scenario = await fixture.seed({ actorOwner: false });
  await expect(
    fixture.run(scenario, 'shared', async (scope, proof) => {
      const permission = await read(scope, proof, [scenario.targetId]);
      await query(sql, scenario.tenantId);
      await revalidate(scope, permission);
      expect.fail('Stale policy read was accepted');
    }),
  ).rejects.toMatchObject({ code });
});
it('rechecks the actual actor after the target owning lookup awaited', async () => {
  const scenario = await fixture.seed({ actorOwner: false });
  const original = fixture.services.identity.findMemberships.bind(fixture.services.identity);
  vi.spyOn(fixture.services.identity, 'findMemberships').mockImplementationOnce(
    async (scope, input) => {
      const targets = await original(scope, input);
      await query(
        "UPDATE identity.memberships SET role='manager' WHERE id=$1",
        scenario.membershipId,
      );
      return targets;
    },
  );
  await expect(
    fixture.run(scenario, 'shared', async (scope, proof) => {
      await read(scope, proof, [scenario.targetId]);
      expect.fail('Actor changed after await but permission was issued');
    }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('propagates owning target lookup failure instead of minting a permission', async () => {
  const scenario = await fixture.seed();
  const original = fixture.services.identity.findMemberships.bind(fixture.services.identity);
  vi.spyOn(fixture.services.identity, 'findMemberships').mockImplementationOnce(
    async (scope, input) => {
      await original(scope, input);
      throw new DatabaseUnavailableError();
    },
  );
  await fixture.run(scenario, 'shared', async (scope, proof) => {
    await denied(read(scope, proof, [scenario.targetId]), 'DEPENDENCY_UNAVAILABLE');
  });
});
it('retains the real runner commit guard if the caller omits a final read revalidation after revoke', async () => {
  const scenario = await fixture.seed();
  await expect(
    fixture.run(scenario, 'shared', async (scope, proof) => {
      await read(scope, proof, [scenario.targetId]);
      await query(
        'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
        scenario.tenantId,
      );
      return 'must not be published';
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});

import { expect, it } from 'vitest';
import {
  Membership,
  MembershipConflictError,
  MembershipDeniedError,
  isEligibleOwner,
  type MembershipState,
} from './memberships.js';

function state(overrides: Partial<MembershipState> = {}): MembershipState {
  return {
    tenantId: 'tenant-a',
    userId: 'employee-a',
    membershipId: 'membership-a',
    email: 'employee@example.test',
    name: 'Employee',
    role: 'manager',
    userEnabled: true,
    membershipEnabled: true,
    hasOwnerGrant: false,
    hasUsableLocalCredential: true,
    configVersion: 5n,
    membershipRevision: 7n,
    credentialRevision: 6n,
    authRevision: 8n,
    ...overrides,
  };
}

it.each(['manager', 'supervisor', 'tenant_admin'] as const)(
  'allows enabled %s to revoke own sessions while preserving every other membership field',
  (role) => {
    const before = state({ role });
    const original = Membership.restore(before);
    const after = original.revokeSessions({ actor: before, expectedConfigVersion: 5n });

    expect(after.snapshot()).toEqual({ ...before, configVersion: 6n, authRevision: 9n });
    expect(original.snapshot()).toEqual(before);
  },
);

it('keeps the only eligible owner eligible after revoking own sessions', () => {
  const before = state({ role: 'tenant_admin', hasOwnerGrant: true });
  const after = Membership.restore(before).revokeSessions({
    actor: before,
    expectedConfigVersion: 5n,
  });

  expect(after.snapshot()).toEqual({ ...before, configVersion: 6n, authRevision: 9n });
  expect(isEligibleOwner(after.snapshot())).toBe(true);
});
it('allows an enabled tenant administrator to revoke another ordinary member', () => {
  const actor = state({
    userId: 'admin-a',
    membershipId: 'admin-membership',
    role: 'tenant_admin',
  });
  const before = state();
  const after = Membership.restore(before).revokeSessions({ actor, expectedConfigVersion: 5n });

  expect(after.snapshot()).toEqual({ ...before, configVersion: 6n, authRevision: 9n });
});
it('rejects a manager attempting to revoke another local account', () => {
  const actor = state({ userId: 'other-manager', membershipId: 'other-membership' });

  expect(() =>
    Membership.restore(state()).revokeSessions({
      actor,
      expectedConfigVersion: 5n,
    }),
  ).toThrow(MembershipDeniedError);
});
it('does not grant a nonowner administrator authority over an owner account', () => {
  const actor = state({
    userId: 'admin-a',
    membershipId: 'admin-membership',
    role: 'tenant_admin',
  });
  const owner = state({ role: 'tenant_admin', hasOwnerGrant: true });

  expect(() =>
    Membership.restore(owner).revokeSessions({
      actor,
      expectedConfigVersion: 5n,
    }),
  ).toThrow(MembershipDeniedError);
});
it('allows an eligible owner to revoke another owner without removing either owner grant', () => {
  const actor = state({
    userId: 'owner-b',
    membershipId: 'owner-b-membership',
    role: 'tenant_admin',
    hasOwnerGrant: true,
  });
  const owner = state({ role: 'tenant_admin', hasOwnerGrant: true });
  const after = Membership.restore(owner).revokeSessions({ actor, expectedConfigVersion: 5n });

  expect(after.snapshot()).toEqual({ ...owner, configVersion: 6n, authRevision: 9n });
  expect(isEligibleOwner(actor)).toBe(true);
  expect(isEligibleOwner(after.snapshot())).toBe(true);
});
it('rejects a foreign tenant even when local user IDs happen to match', () => {
  const actor = state({ tenantId: 'tenant-b', role: 'tenant_admin', hasOwnerGrant: true });

  expect(() =>
    Membership.restore(state()).revokeSessions({
      actor,
      expectedConfigVersion: 5n,
    }),
  ).toThrow(MembershipDeniedError);
});

it.each([
  { userEnabled: false },
  { membershipEnabled: false },
  { hasUsableLocalCredential: false },
])('rejects an inactive local actor %j', (override) => {
  const actor = state(override);

  expect(() =>
    Membership.restore(state()).revokeSessions({
      actor,
      expectedConfigVersion: 5n,
    }),
  ).toThrow(MembershipDeniedError);
});
it.each([{ userEnabled: false }, { membershipEnabled: false }])(
  'rejects an inactive target %j without advancing its revisions',
  (override) => {
    const actor = state({
      userId: 'admin-a',
      membershipId: 'admin-membership',
      role: 'tenant_admin',
    });
    const before = state(override);
    const target = Membership.restore(before);

    expect(() => target.revokeSessions({ actor, expectedConfigVersion: 5n })).toThrow(
      MembershipDeniedError,
    );
    expect(target.snapshot()).toEqual(before);
  },
);
it('rejects stale Identity configVersion without using the Access config version', () => {
  const before = state();
  const target = Membership.restore(before);

  expect(() =>
    target.revokeSessions({
      actor: before,
      expectedConfigVersion: 4n,
    }),
  ).toThrow(MembershipConflictError);
  expect(target.snapshot()).toEqual(before);
});
it.each([
  ['auth maximum', { authRevision: 9223372036854775807n }],
  ['config maximum', { configVersion: 9223372036854775807n }],
  ['auth zero', { authRevision: 0n }],
  ['config zero', { configVersion: 0n }],
] as const)('rejects %s without advancing signed64 counters', (label, override) => {
  const before = state(override);
  const target = Membership.restore(before);

  expect(() =>
    target.revokeSessions({
      actor: before,
      expectedConfigVersion: before.configVersion,
    }),
  ).toThrow(MembershipConflictError);
  expect(target.snapshot(), label).toEqual(before);
});

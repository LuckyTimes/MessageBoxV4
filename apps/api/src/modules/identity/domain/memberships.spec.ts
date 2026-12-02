import { describe, expect, it } from 'vitest';
import {
  Membership,
  type MembershipState,
  MembershipDeniedError,
  MembershipConflictError,
  LastOwnerError,
  isEligibleOwner,
} from './memberships.js';

const owner: MembershipState = {
  tenantId: 'tenant-a',
  userId: 'owner',
  membershipId: 'owner-membership',
  email: 'Owner@example.test',
  name: 'Owner',
  role: 'tenant_admin',
  userEnabled: true,
  membershipEnabled: true,
  hasOwnerGrant: true,
  hasUsableLocalCredential: true,
  configVersion: 1n,
  membershipRevision: 1n,
  credentialRevision: 1n,
  authRevision: 1n,
};

describe('Identity membership invariants', () => {
  it('rejects disabling the final eligible owner without mutating state', () => {
    const member = Membership.restore(owner);
    expect(() =>
      member.update({
        actor: owner,
        expectedConfigVersion: 1n,
        patch: { userEnabled: false },
        otherEligibleOwners: 0,
      }),
    ).toThrow(LastOwnerError);
    expect(member.snapshot()).toEqual(owner);
  });

  it('allows an owner change only with another eligible owner and advances revocation', () => {
    const updated = Membership.restore(owner)
      .update({
        actor: owner,
        expectedConfigVersion: 1n,
        patch: { userEnabled: false },
        otherEligibleOwners: 1,
      })
      .snapshot();
    expect(updated.userEnabled).toBe(false);
    expect(updated.authRevision).toBe(2n);
    expect(updated.membershipRevision).toBe(2n);
    expect(updated.configVersion).toBe(2n);
    expect(updated.email).toBe(owner.email);
  });

  it('rejects stale configuration before changing a credential', () => {
    expect(() =>
      Membership.restore(owner).update({
        actor: owner,
        expectedConfigVersion: 0n,
        patch: { credentialChanged: true },
        otherEligibleOwners: 0,
      }),
    ).toThrow(MembershipConflictError);
  });

  it('denies an administrator without owner authority editing an owner', () => {
    expect(() =>
      Membership.restore(owner).update({
        actor: { ...owner, hasOwnerGrant: false },
        expectedConfigVersion: 1n,
        patch: { name: 'Changed' },
        otherEligibleOwners: 1,
      }),
    ).toThrow(MembershipDeniedError);
  });

  it('denies cross-tenant and disabled actor authority', () => {
    const target = Membership.restore({ ...owner, hasOwnerGrant: false });
    expect(() =>
      target.update({
        actor: { ...owner, tenantId: 'tenant-b' },
        expectedConfigVersion: 1n,
        patch: { name: 'Changed' },
        otherEligibleOwners: 1,
      }),
    ).toThrow(MembershipDeniedError);
    expect(() =>
      target.update({
        actor: { ...owner, userEnabled: false },
        expectedConfigVersion: 1n,
        patch: { name: 'Changed' },
        otherEligibleOwners: 1,
      }),
    ).toThrow(MembershipDeniedError);
  });

  it('does not allow an owner grant to survive role demotion', () => {
    expect(() =>
      Membership.restore(owner).update({
        actor: owner,
        expectedConfigVersion: 1n,
        patch: { role: 'manager' },
        otherEligibleOwners: 1,
      }),
    ).toThrow(MembershipDeniedError);
  });

  it('changes harmless configuration without revoking membership or authentication', () => {
    const updated = Membership.restore(owner)
      .update({
        actor: owner,
        expectedConfigVersion: 1n,
        patch: { name: 'Changed' },
        otherEligibleOwners: 0,
      })
      .snapshot();
    expect(updated.configVersion).toBe(2n);
    expect(updated.membershipRevision).toBe(1n);
    expect(updated.authRevision).toBe(1n);
    expect(updated.credentialRevision).toBe(1n);
  });

  it('invalidates authentication on an explicit credential change', () => {
    const updated = Membership.restore(owner)
      .update({
        actor: owner,
        expectedConfigVersion: 1n,
        patch: { credentialChanged: true },
        otherEligibleOwners: 0,
      })
      .snapshot();
    expect(updated.credentialRevision).toBe(2n);
    expect(updated.authRevision).toBe(2n);
    expect(updated.membershipRevision).toBe(1n);
  });

  it('never restores an old auth revision on reenable', () => {
    const disabled = { ...owner, userEnabled: false, authRevision: 5n };
    const updated = Membership.restore(disabled)
      .update({
        actor: owner,
        expectedConfigVersion: 1n,
        patch: { userEnabled: true },
        otherEligibleOwners: 1,
      })
      .snapshot();
    expect(updated.authRevision).toBe(5n);
    expect(updated.membershipRevision).toBe(2n);
  });

  it('does not count an unusable credential as an eligible owner', () => {
    expect(isEligibleOwner({ ...owner, hasUsableLocalCredential: false })).toBe(false);
  });
});

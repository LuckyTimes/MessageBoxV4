import { DomainError } from '#shared/domain/domain-error';

export type MembershipRole = 'manager' | 'supervisor' | 'tenant_admin';
export type MembershipState = Readonly<{
  tenantId: string;
  userId: string;
  membershipId: string;
  email: string;
  name: string;
  role: MembershipRole;
  userEnabled: boolean;
  membershipEnabled: boolean;
  hasOwnerGrant: boolean;
  hasUsableLocalCredential: boolean;
  configVersion: bigint;
  membershipRevision: bigint;
  credentialRevision: bigint;
  authRevision: bigint;
}>;
export type MembershipPatch = Readonly<{
  name?: string;
  role?: MembershipRole;
  userEnabled?: boolean;
  membershipEnabled?: boolean;
  hasOwnerGrant?: boolean;
  credentialChanged?: boolean;
}>;
export type MembershipUpdate = Readonly<{
  actor: MembershipState;
  expectedConfigVersion: bigint;
  patch: MembershipPatch;
  otherEligibleOwners: number;
}>;

export class MembershipDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Membership change is not permitted.');
  }
}
export class MembershipConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Membership has changed.');
  }
}
export class LastOwnerError extends DomainError {
  readonly code = 'LAST_OWNER';
  readonly kind = 'conflict';
  constructor() {
    super('The workspace must retain an eligible owner.');
  }
}

export function isEligibleOwner(member: MembershipState): boolean {
  return (
    member.hasOwnerGrant &&
    member.role === 'tenant_admin' &&
    member.userEnabled &&
    member.membershipEnabled &&
    member.hasUsableLocalCredential
  );
}

function requireAuthority(
  actor: MembershipState,
  target: MembershipState,
  patch: MembershipPatch,
): void {
  if (
    actor.tenantId !== target.tenantId ||
    !actor.userEnabled ||
    !actor.membershipEnabled ||
    actor.role !== 'tenant_admin'
  )
    throw new MembershipDeniedError();
  if ((target.hasOwnerGrant || patch.hasOwnerGrant === true) && !isEligibleOwner(actor)) {
    throw new MembershipDeniedError();
  }
}

function requireSessionRevocationAuthority(actor: MembershipState, target: MembershipState): void {
  if (
    actor.tenantId !== target.tenantId ||
    !actor.userEnabled ||
    !actor.membershipEnabled ||
    !actor.hasUsableLocalCredential ||
    !target.userEnabled ||
    !target.membershipEnabled
  ) {
    throw new MembershipDeniedError();
  }
  if (actor.userId !== target.userId) requireAuthority(actor, target, {});
}

function changesAuthority(current: MembershipState, patch: MembershipPatch): boolean {
  return (
    (patch.role !== undefined && patch.role !== current.role) ||
    (patch.userEnabled !== undefined && patch.userEnabled !== current.userEnabled) ||
    (patch.membershipEnabled !== undefined &&
      patch.membershipEnabled !== current.membershipEnabled) ||
    (patch.hasOwnerGrant !== undefined && patch.hasOwnerGrant !== current.hasOwnerGrant)
  );
}

function revokesAuthentication(current: MembershipState, patch: MembershipPatch): boolean {
  return (
    patch.credentialChanged === true ||
    (current.userEnabled && patch.userEnabled === false) ||
    (current.membershipEnabled && patch.membershipEnabled === false)
  );
}

function nextState(current: MembershipState, patch: MembershipPatch): MembershipState {
  const authorityChanged = changesAuthority(current, patch);
  const revoked = revokesAuthentication(current, patch);
  return {
    ...current,
    name: patch.name ?? current.name,
    role: patch.role ?? current.role,
    userEnabled: patch.userEnabled ?? current.userEnabled,
    membershipEnabled: patch.membershipEnabled ?? current.membershipEnabled,
    hasOwnerGrant: patch.hasOwnerGrant ?? current.hasOwnerGrant,
    hasUsableLocalCredential: patch.credentialChanged === true || current.hasUsableLocalCredential,
    configVersion: current.configVersion + 1n,
    membershipRevision: current.membershipRevision + (authorityChanged ? 1n : 0n),
    credentialRevision: current.credentialRevision + (patch.credentialChanged ? 1n : 0n),
    authRevision: current.authRevision + (revoked ? 1n : 0n),
  };
}

export class Membership {
  private constructor(private readonly state: MembershipState) {}

  static restore(state: MembershipState): Membership {
    return new Membership({ ...state });
  }

  snapshot(): MembershipState {
    return { ...this.state };
  }

  revokeSessions(
    input: Readonly<{ actor: MembershipState; expectedConfigVersion: bigint }>,
  ): Membership {
    requireSessionRevocationAuthority(input.actor, this.state);
    if (this.state.configVersion !== input.expectedConfigVersion)
      throw new MembershipConflictError();
    const revisions = [this.state.authRevision, this.state.configVersion];
    if (revisions.some((revision) => revision < 1n || revision >= 9223372036854775807n))
      throw new MembershipConflictError();
    return new Membership({
      ...this.state,
      authRevision: this.state.authRevision + 1n,
      configVersion: this.state.configVersion + 1n,
    });
  }

  update(input: MembershipUpdate): Membership {
    requireAuthority(input.actor, this.state, input.patch);
    if (this.state.configVersion !== input.expectedConfigVersion)
      throw new MembershipConflictError();
    const next = nextState(this.state, input.patch);
    if (next.hasOwnerGrant && next.role !== 'tenant_admin') throw new MembershipDeniedError();
    if (!Number.isSafeInteger(input.otherEligibleOwners) || input.otherEligibleOwners < 0) {
      throw new MembershipDeniedError();
    }
    if (!isEligibleOwner(next) && input.otherEligibleOwners === 0) throw new LastOwnerError();
    return new Membership(next);
  }
}

import type { TransactionScope } from '#platform/database/transaction-scope';
import type { MembershipState } from '../domain/memberships.js';
import type { IdentityUpdate, IdentitySessionRevocation } from './memberships.js';

export type MembershipSelfChangeTerminalContext = Readonly<{
  tenantId: string;
  userId: string;
  membershipId: string;
  authorityChanged: boolean;
}>;

export abstract class MembershipSelfChangeFacade {
  abstract apply(
    scope: TransactionScope,
    input: IdentityUpdate,
  ): Promise<Readonly<{ member: MembershipState; receipt: object }>>;
  abstract applyRevocation(
    scope: TransactionScope,
    input: IdentitySessionRevocation,
  ): Promise<Readonly<{ member: MembershipState; receipt: object }>>;
  abstract requireTerminalContext(
    scope: TransactionScope,
    receipt: unknown,
  ): Promise<MembershipSelfChangeTerminalContext>;
  abstract finish(receipt: unknown): void;
}

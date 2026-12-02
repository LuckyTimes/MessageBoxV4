import type { Membership } from './memberships.js';
export type PersistMembershipChange = Readonly<{
  expectedConfigVersion: bigint;
  actorUserId: string;
  eventId: string;
  encodedCredential?: string;
  reason?: 'authentication_revoked';
}>;
export abstract class MembershipRepository {
  abstract findMany(userIds: readonly string[]): Promise<readonly Membership[]>;
  abstract find(userId: string): Promise<Membership | null>;
  abstract countOtherEligibleOwners(userId: string): Promise<number>;
  abstract save(member: Membership, change: PersistMembershipChange): Promise<void>;
}

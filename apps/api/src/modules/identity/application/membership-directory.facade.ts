import type { TransactionScope } from '#platform/database/transaction-scope';
import type { MembershipRole } from '../domain/memberships.js';

export type MembershipDirectoryQuery = Readonly<{ afterUserId?: string; limit: number }>;
export type MembershipDirectoryEntry = Readonly<{
  id: string;
  email: string;
  name: string;
  role: MembershipRole;
  enabled: boolean;
  hasOwnerGrant: boolean;
  configVersion: string;
}>;
export type MembershipDirectoryPage = Readonly<{
  items: readonly MembershipDirectoryEntry[];
  nextAfterUserId: string | null;
}>;
/** Internal tenant facts only; the administration caller must authorize membership_list. */
export abstract class MembershipDirectoryFacade {
  abstract list(
    scope: TransactionScope,
    query: MembershipDirectoryQuery,
  ): Promise<MembershipDirectoryPage>;
}

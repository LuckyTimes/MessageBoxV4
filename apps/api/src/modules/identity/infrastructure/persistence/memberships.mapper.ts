import { Membership } from '../../domain/memberships.js';
import type {
  identityUsers,
  identityMemberships,
  identityCredentials,
} from './memberships.table.js';
export type MembershipRow = Readonly<{
  user: typeof identityUsers.$inferSelect;
  membership: typeof identityMemberships.$inferSelect;
  credential: typeof identityCredentials.$inferSelect;
}>;
export function restoreMembership(
  row: MembershipRow,
  hasUsableLocalCredential: boolean,
): Membership {
  return Membership.restore({
    tenantId: row.user.tenantId,
    userId: row.user.id,
    membershipId: row.membership.id,
    email: row.user.email,
    name: row.user.name,
    role: row.membership.role,
    userEnabled: row.user.enabled,
    membershipEnabled: row.membership.enabled,
    hasOwnerGrant: row.membership.hasOwnerGrant,
    hasUsableLocalCredential,
    configVersion: row.membership.configVersion,
    membershipRevision: row.membership.membershipRevision,
    credentialRevision: row.credential.credentialRevision,
    authRevision: row.membership.authRevision,
  });
}

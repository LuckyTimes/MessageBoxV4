import type { TransactionScope } from '#platform/database/transaction-scope';

export interface ReadAccountGroups {
  readonly accountId: string;
  readonly groupIds: readonly string[];
}
export interface CurrentReadAccessFacts {
  readonly tenantId: string;
  readonly userId: string;
  readonly accessRevision: number;
  readonly configVersion: number;
  readonly userGroupIds: readonly string[];
  readonly permittedAccountIds: readonly string[];
  readonly accountGroups: readonly ReadAccountGroups[];
}
export type CurrentReadAccessFactsResult =
  | { readonly status: 'found'; readonly facts: CurrentReadAccessFacts }
  | { readonly status: 'missing' };

/**
 * Access-owned full projection under a genuine live tenant-authority S/X fence.
 * Missing explicit user policy or tenant revision denies the whole projection.
 * Account IDs represent stored group intersections, never account existence.
 * No candidate cap, pagination, truncation, role inference or default policy.
 * Genuine database failures propagate as DEPENDENCY_UNAVAILABLE.
 */
export abstract class CurrentReadAccessFactsPort {
  abstract find(scope: TransactionScope, userId: string): Promise<CurrentReadAccessFactsResult>;
}

/**
 * Fixed current-and-historical ACL parameters for one Messaging SQL snapshot.
 * Internal immutable data, never a client DTO or independently accepted grant.
 * The consuming query applies current ACL before historical visibility and before
 * projection/fingerprint/pagination. Null current-group fallback requires an actual
 * same-subject conversation/account association, irrespective of subject kind.
 * This does not authorize mutation or provider dispatch.
 */
export interface CheckedAccessReadPlan {
  readonly policyVersion: 'current-and-historical-v1';
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly isTenantAdmin: boolean;
  readonly userGroupIds: readonly string[];
  readonly permittedAccountIds: readonly string[];
  readonly accountGroups: readonly ReadAccountGroups[];
  readonly lifecycleRevision: number;
  readonly membershipRevision: bigint;
  readonly credentialRevision: bigint;
  readonly authRevision: bigint;
  readonly accessRevision: number;
  readonly configVersion: number;
}
export abstract class AccessReadFacade {
  abstract create(scope: TransactionScope, context: unknown): Promise<object>;
  abstract revalidate(scope: TransactionScope, plan: unknown): Promise<CheckedAccessReadPlan>;
}

import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { SendPolicySnapshot } from '../domain/groups-policy.js';

export const maxCurrentAccessAccountIds = 100;

export interface CurrentAccessFactsRequest {
  readonly userId: string;
  readonly accountIds: readonly string[];
}

export interface CurrentAccountGroupFacts {
  readonly accountId: string;
  readonly configVersion: number;
  readonly groupIds: readonly string[];
}

export interface CurrentAccessFacts {
  readonly tenantId: string;
  readonly userId: string;
  readonly accessRevision: number;
  readonly configVersion: number;
  readonly userGroupIds: readonly string[];
  readonly sendPolicy: SendPolicySnapshot;
  readonly accountGroups: readonly CurrentAccountGroupFacts[];
}

export type CurrentAccessFactsResult =
  { readonly status: 'found'; readonly facts: CurrentAccessFacts } | { readonly status: 'missing' };

/**
 * Read-only Access-owned facts; this port neither authenticates nor grants permission.
 * The adapter validates the live scope through TransactionRunner, with the tenant's
 * rank10 shared-or-exclusive authority fence, before reading on that same connection.
 * A reconstructed, foreign, closed or lock-insufficient scope must fail closed.
 *
 * Before I/O, reject an empty user ID or any empty/duplicate account ID, and more
 * than maxCurrentAccessAccountIds IDs. Zero requested accounts is valid. Snapshot
 * request IDs before awaiting; never truncate or reinterpret an invalid request.
 * The bound is a per-request batch limit, not a visible-list pagination limit.
 *
 * Found requires the user's explicit policy row, tenant authority revision and
 * one account assignment state row for every requested account. Account groups
 * contain exactly those requested IDs, once each, with their own configVersion.
 * Observed empty groups are valid only with the corresponding state row.
 * A missing required row returns missing for the entire projection, never
 * partial facts, an invented revision, inferred inherit or cached permissions.
 *
 * configVersion covers user groups and send selection; accessRevision is the
 * tenant-wide authorization revision and must not replace configVersion.
 * sendPolicy retains the full authoritative selection, including selected-empty.
 * All collections are immutable snapshots and contain same-tenant facts only.
 * They are internal data, not a wire DTO, principal or transaction proof.
 *
 * Genuine DB/configuration failures propagate as DEPENDENCY_UNAVAILABLE errors,
 * never missing. Identity roles, membership and authentication are owned elsewhere.
 */
export abstract class CurrentAccessFactsPort {
  abstract find(
    scope: TransactionScope,
    request: CurrentAccessFactsRequest,
  ): Promise<CurrentAccessFactsResult>;
}

export type AccessAuthenticationKind =
  'local_cookie' | 'full_iframe' | 'dialog_iframe' | 'platform' | 'original_session_background';

export interface AccessContextRequest {
  readonly kind: AccessAuthenticationKind;
  readonly proof: unknown;
}

export type AccessAdministrationOperation =
  | 'community_create_unassigned'
  | 'provider_read_boundary'
  | 'group_list'
  | 'membership_list'
  | 'audit_read'
  | 'user_group_policy_read'
  | 'group_create'
  | 'group_rename'
  | 'group_delete'
  | 'account_groups_read'
  | 'account_groups_replace'
  | 'user_groups_replace'
  | 'user_send_policy_set'
  | 'membership_create'
  | 'membership_update'
  | 'sessions_revoke_all';

export interface AccessAdministrationRequest {
  readonly operation: AccessAdministrationOperation;
  readonly targetUserIds: readonly string[];
}

export interface CheckedAdministrationTarget {
  readonly userId: string;
  readonly hasOwnerGrant: boolean;
  readonly configVersion: bigint;
}

export interface CheckedAdministrationFacts {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly operation: AccessAdministrationOperation;
  readonly lifecycleRevision: number;
  readonly membershipRevision: bigint;
  readonly credentialRevision: bigint;
  readonly authRevision: bigint;
  readonly accessRevision: number;
  readonly configVersion: number;
  readonly targets: readonly CheckedAdministrationTarget[];
}

/**
 * Contexts and permissions are opaque runtime-registered objects, not serializable grants.
 * A permission is consumed only by fresh revalidation in the same live transaction scope.
 * These facts do not establish resource existence, CAS, reference safety or DispatchPermit.
 */
export interface CurrentAccessProjection {
  readonly role: 'tenant_admin' | 'supervisor' | 'manager';
  readonly hasOwnerGrant: boolean;
  readonly groupIds: readonly string[];
  readonly sendPolicy: SendPolicySnapshot;
  readonly configVersion: number;
  readonly accessRevision: number;
}
export abstract class AccessFacade {
  abstract currentProjection(
    scope: TransactionScope,
    context: unknown,
  ): Promise<CurrentAccessProjection>;
  abstract resolveCurrentContext(
    scope: TransactionScope,
    request: AccessContextRequest,
  ): Promise<object>;
  abstract authorizeAdministration(
    scope: TransactionScope,
    context: unknown,
    request: AccessAdministrationRequest,
  ): Promise<object>;
  abstract revalidateAdministration(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedAdministrationFacts>;
}

export class AccessDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access is not permitted.');
  }
}
export class AccessContextUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Authentication context is unavailable.');
  }
}

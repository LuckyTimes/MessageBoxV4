import type { SendPolicy } from '../domain/groups-policy.js';
import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope } from '#platform/database/transaction-scope';

export interface GroupCatalogEntry {
  readonly id: string;
  readonly name: string;
  readonly configVersion: number;
}
export interface CreateGroupRecord {
  readonly id: string;
  readonly name: string;
  readonly eventId: string;
}
export interface RenameGroupRecord {
  readonly id: string;
  readonly name: string;
  readonly expectedVersion: number;
  readonly eventId: string;
}
export interface DeleteGroupRecord {
  readonly id: string;
  readonly expectedVersion: number;
  readonly eventId: string;
}
export class GroupAssignmentConflictError extends DomainError {
  readonly code = 'ASSIGNMENT_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Group configuration cannot be removed.');
  }
}

export interface GroupCatalogChange {
  readonly changed: boolean;
  readonly group: GroupCatalogEntry;
}

export class GroupUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Group is unavailable');
  }
}
export class GroupVersionConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Group configuration changed');
  }
}
export class InvalidGroupRecordError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid group configuration');
  }
}

/**
 * Internal owning storage, not an authorization facade or wire API.
 * Application workflows must authorize current actor/purpose before calling.
 * Every method checks a registered tenant fence; writes stage their catalog intent
 * in the supplied transaction. Deletion methods check own references only; the trusted
 * Administration workflow must also check Messaging references under the same tenant X fence.
 */
export abstract class GroupCatalogRepository {
  abstract preflightDelete(
    scope: TransactionScope,
    input: Readonly<{ id: string; expectedVersion: number }>,
  ): Promise<void>;
  abstract delete(scope: TransactionScope, input: DeleteGroupRecord): Promise<GroupCatalogEntry>;
  abstract find(scope: TransactionScope, id: string): Promise<GroupCatalogEntry | null>;
  abstract list(scope: TransactionScope): Promise<readonly GroupCatalogEntry[]>;
  abstract create(scope: TransactionScope, input: CreateGroupRecord): Promise<GroupCatalogEntry>;
  abstract rename(scope: TransactionScope, input: RenameGroupRecord): Promise<GroupCatalogChange>;
}

export class AccessStateConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Access state conflicts with the requested operation');
  }
}
export abstract class AccessRecordIds {
  abstract next(): string;
}
export interface InitialUserAccess {
  readonly id: string;
  readonly userId: string;
  readonly policy: SendPolicy;
}
export interface InitialAccountAccess {
  readonly id: string;
  readonly accountId: string;
}
export interface AuthorityChange {
  readonly expectedRevision: number;
  readonly eventId: string;
}

/**
 * Internal storage stages only: the owning workflow must finalize exactly once in
 * the same transaction before reporting success. Initializers never infer inherit
 * from absent rows or claim to authorize their caller.
 */
export abstract class GrantsStateRepository {
  abstract stageUserSendPolicy(
    scope: TransactionScope,
    change: UserSelectionChange,
  ): Promise<boolean>;
  abstract initializeTenant(scope: TransactionScope, id: string): Promise<void>;
  abstract initializeUser(scope: TransactionScope, input: InitialUserAccess): Promise<void>;
  abstract initializeAccount(scope: TransactionScope, input: InitialAccountAccess): Promise<void>;
  abstract findUserConfig(scope: TransactionScope, userId: string): Promise<number | null>;
  abstract findUsersSelectingAccount(
    scope: TransactionScope,
    accountId: string,
  ): Promise<readonly string[]>;
  abstract finalizeAuthorityChange(
    scope: TransactionScope,
    change: AuthorityChange,
  ): Promise<number>;
}

export interface UserSelectionChange {
  readonly userId: string;
  readonly expectedVersion: number;
  readonly policy: SendPolicy;
}
export interface UserGroupChange extends UserSelectionChange {
  readonly groupIds: readonly string[];
}
export interface AccountGroupChange {
  readonly accountId: string;
  readonly expectedVersion: number;
  readonly groupIds: readonly string[];
  readonly users: readonly UserSelectionChange[];
}

/** Stages a complete validated storage delta; caller owns authorization and one finalization. */
export abstract class GroupGrantsRepository {
  abstract validateInitialUserGroups(
    scope: TransactionScope,
    input: InitialUserGroups,
  ): Promise<void>;
  abstract initializeUserGroups(scope: TransactionScope, input: InitialUserGroups): Promise<void>;
  abstract stageUserGroups(scope: TransactionScope, change: UserGroupChange): Promise<boolean>;
  abstract stageAccountGroups(
    scope: TransactionScope,
    change: AccountGroupChange,
  ): Promise<boolean>;
}

export interface InitialUserGroups {
  readonly userId: string;
  readonly groupIds: readonly string[];
}

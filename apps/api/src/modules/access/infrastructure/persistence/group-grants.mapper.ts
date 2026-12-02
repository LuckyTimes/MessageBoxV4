import {
  AccessStateConflictError,
  InvalidGroupRecordError,
} from '../../application/groups-policy.js';
import type { AccountGroupChange, UserGroupChange } from '../../application/groups-policy.js';
import type { SendPolicySnapshot } from '../../domain/groups-policy.js';

export interface StoredUserPolicy {
  readonly userId: string;
  readonly configVersion: number;
  readonly mode: 'inherit' | 'selected';
}
export interface StoredSelection {
  readonly userId: string;
  readonly accountId: string;
}
export interface UserDelta {
  readonly userId: string;
  readonly expectedVersion: number;
  readonly policy: SendPolicySnapshot;
}
export interface UserGroupsDelta extends UserDelta {
  readonly groupIds: readonly string[];
}
export interface AccountGroupsDelta {
  readonly accountId: string;
  readonly expectedVersion: number;
  readonly groupIds: readonly string[];
  readonly users: readonly UserDelta[];
}
export interface PrunedUser {
  readonly userId: string;
  readonly expectedVersion: number;
}

function uniqueIds(ids: readonly string[]): readonly string[] {
  if (ids.some((id) => id.length === 0) || new Set(ids).size !== ids.length)
    throw new InvalidGroupRecordError();
  return Object.freeze([...ids]);
}
export function sameIds(left: readonly string[], right: readonly string[]): boolean {
  const set = new Set(left);
  return set.size === right.length && right.every((id) => set.has(id));
}
export function snapshotUserDelta(change: UserGroupChange): UserGroupsDelta {
  if (!change.userId) throw new InvalidGroupRecordError();
  return Object.freeze({
    userId: change.userId,
    expectedVersion: change.expectedVersion,
    groupIds: uniqueIds(change.groupIds),
    policy: change.policy.snapshot,
  });
}
export function snapshotAccountDelta(change: AccountGroupChange): AccountGroupsDelta {
  if (!change.accountId) throw new InvalidGroupRecordError();
  uniqueIds(change.users.map((user) => user.userId));
  return Object.freeze({
    accountId: change.accountId,
    expectedVersion: change.expectedVersion,
    groupIds: uniqueIds(change.groupIds),
    users: Object.freeze(
      change.users.map((user) =>
        Object.freeze({
          userId: user.userId,
          expectedVersion: user.expectedVersion,
          policy: user.policy.snapshot,
        }),
      ),
    ),
  });
}
export function assertVersion(current: number, expected: number): void {
  if (!Number.isSafeInteger(expected) || current !== expected || expected < 1)
    throw new AccessStateConflictError();
}
export function assertIncrementable(version: number): void {
  if (version >= Number.MAX_SAFE_INTEGER) throw new AccessStateConflictError();
}
function removedSelection(
  current: StoredUserPolicy,
  old: readonly string[],
  next: SendPolicySnapshot,
): readonly string[] {
  if (current.mode !== next.mode) throw new InvalidGroupRecordError();
  if (next.mode === 'inherit') {
    if (old.length !== 0) throw new AccessStateConflictError();
    return [];
  }
  if (next.accountIds.some((id) => !old.includes(id))) throw new InvalidGroupRecordError();
  return old.filter((id) => !next.accountIds.includes(id));
}
export function prepareUserChange(
  change: UserGroupsDelta,
  current: StoredUserPolicy,
  groupIds: readonly string[],
  selection: readonly string[],
): Readonly<{ changed: boolean; removed: readonly string[] }> {
  assertVersion(current.configVersion, change.expectedVersion);
  const removed = removedSelection(current, selection, change.policy);
  const changed = !sameIds(groupIds, change.groupIds) || removed.length !== 0;
  if (changed) assertIncrementable(current.configVersion);
  return Object.freeze({ changed, removed: Object.freeze(removed) });
}
export function prepareAccountUsers(
  change: AccountGroupsDelta,
  current: readonly StoredUserPolicy[],
  selections: readonly StoredSelection[],
): readonly PrunedUser[] {
  if (
    !sameIds(
      current.map((user) => user.userId),
      change.users.map((user) => user.userId),
    )
  ) {
    throw new InvalidGroupRecordError();
  }
  const policies = new Map(current.map((user) => [user.userId, user]));
  const byUser = new Map<string, string[]>();
  for (const selection of selections) {
    const ids = byUser.get(selection.userId) ?? [];
    ids.push(selection.accountId);
    byUser.set(selection.userId, ids);
  }
  const pruned: PrunedUser[] = [];
  for (const user of change.users) {
    const policy = policies.get(user.userId);
    if (!policy) throw new InvalidGroupRecordError();
    assertVersion(policy.configVersion, user.expectedVersion);
    const removed = removedSelection(policy, byUser.get(user.userId) ?? [], user.policy);
    if (removed.some((id) => id !== change.accountId)) throw new InvalidGroupRecordError();
    if (removed.length !== 0) {
      assertIncrementable(policy.configVersion);
      pruned.push(Object.freeze({ userId: user.userId, expectedVersion: user.expectedVersion }));
    }
  }
  return Object.freeze(pruned);
}

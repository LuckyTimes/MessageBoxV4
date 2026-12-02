import { and, eq, inArray, or, sql } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import {
  AccessStateConflictError,
  GroupUnavailableError,
  InvalidGroupRecordError,
} from '../../application/groups-policy.js';
import type { AccessRecordIds } from '../../application/groups-policy.js';
import {
  accountAssignmentStates,
  accountGroups,
  groups,
  userSendAccounts,
  userSendPolicies,
} from './groups-policy.table.js';
import {
  assertIncrementable,
  assertVersion,
  prepareAccountUsers,
  sameIds,
} from './group-grants.mapper.js';
import type { AccountGroupsDelta, PrunedUser } from './group-grants.mapper.js';

export async function writeAccountGroupDelta(
  database: DatabaseConnection,
  tenantId: string,
  change: AccountGroupsDelta,
  ids: AccessRecordIds,
): Promise<boolean> {
  const [current] = await database
    .select()
    .from(accountAssignmentStates)
    .where(
      and(
        eq(accountAssignmentStates.tenantId, tenantId),
        eq(accountAssignmentStates.accountId, change.accountId),
      ),
    );
  if (!current) throw new GroupUnavailableError();
  assertVersion(current.configVersion, change.expectedVersion);
  const oldGroups = await database
    .select({ groupId: accountGroups.groupId })
    .from(accountGroups)
    .where(
      and(eq(accountGroups.tenantId, tenantId), eq(accountGroups.accountId, change.accountId)),
    );
  await requireGroups(database, tenantId, change.groupIds);
  const pruned = await prepareAffectedUsers(database, tenantId, change);
  if (
    sameIds(
      oldGroups.map((row) => row.groupId),
      change.groupIds,
    )
  ) {
    if (pruned.length !== 0) throw new InvalidGroupRecordError();
    return false;
  }
  assertIncrementable(current.configVersion);
  await bumpAccount(database, tenantId, change);
  await replaceAccountGroups(database, tenantId, change, ids);
  await pruneAccountSelection(database, tenantId, change.accountId, pruned);
  return true;
}

async function prepareAffectedUsers(
  database: DatabaseConnection,
  tenantId: string,
  change: AccountGroupsDelta,
): Promise<readonly PrunedUser[]> {
  const affected = database
    .select({ userId: userSendAccounts.userId })
    .from(userSendAccounts)
    .where(
      and(
        eq(userSendAccounts.tenantId, tenantId),
        eq(userSendAccounts.accountId, change.accountId),
      ),
    );
  const current = await database
    .select({
      userId: userSendPolicies.userId,
      configVersion: userSendPolicies.configVersion,
      mode: userSendPolicies.mode,
    })
    .from(userSendPolicies)
    .where(
      and(eq(userSendPolicies.tenantId, tenantId), inArray(userSendPolicies.userId, affected)),
    );
  const selections = await database
    .select({ userId: userSendAccounts.userId, accountId: userSendAccounts.accountId })
    .from(userSendAccounts)
    .where(
      and(eq(userSendAccounts.tenantId, tenantId), inArray(userSendAccounts.userId, affected)),
    );
  return prepareAccountUsers(change, current, selections);
}

async function bumpAccount(
  database: DatabaseConnection,
  tenantId: string,
  change: AccountGroupsDelta,
): Promise<void> {
  const rows = await database
    .update(accountAssignmentStates)
    .set({
      configVersion: change.expectedVersion + 1,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(accountAssignmentStates.tenantId, tenantId),
        eq(accountAssignmentStates.accountId, change.accountId),
        eq(accountAssignmentStates.configVersion, change.expectedVersion),
      ),
    )
    .returning({ id: accountAssignmentStates.id });
  if (rows.length !== 1) throw new AccessStateConflictError();
}

async function replaceAccountGroups(
  database: DatabaseConnection,
  tenantId: string,
  change: AccountGroupsDelta,
  ids: AccessRecordIds,
): Promise<void> {
  await database
    .delete(accountGroups)
    .where(
      and(eq(accountGroups.tenantId, tenantId), eq(accountGroups.accountId, change.accountId)),
    );
  if (change.groupIds.length === 0) return;
  await database.insert(accountGroups).values(
    change.groupIds.map((groupId) => ({
      id: ids.next(),
      tenantId,
      accountId: change.accountId,
      groupId,
    })),
  );
}

async function pruneAccountSelection(
  database: DatabaseConnection,
  tenantId: string,
  accountId: string,
  users: readonly PrunedUser[],
): Promise<void> {
  if (users.length === 0) return;
  const rows = await database
    .update(userSendPolicies)
    .set({
      configVersion: sql`${userSendPolicies.configVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(userSendPolicies.tenantId, tenantId),
        or(
          ...users.map((user) =>
            and(
              eq(userSendPolicies.userId, user.userId),
              eq(userSendPolicies.configVersion, user.expectedVersion),
            ),
          ),
        ),
      ),
    )
    .returning({ id: userSendPolicies.id });
  if (rows.length !== users.length) throw new AccessStateConflictError();
  await database.delete(userSendAccounts).where(
    and(
      eq(userSendAccounts.tenantId, tenantId),
      eq(userSendAccounts.accountId, accountId),
      inArray(
        userSendAccounts.userId,
        users.map((user) => user.userId),
      ),
    ),
  );
}

async function requireGroups(
  database: DatabaseConnection,
  tenantId: string,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;
  const rows = await database
    .select({ id: groups.id })
    .from(groups)
    .where(and(eq(groups.tenantId, tenantId), inArray(groups.id, [...ids])));
  if (rows.length !== ids.length) throw new GroupUnavailableError();
}

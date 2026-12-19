import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { providerAuth as auth } from './persistence/provider-auth.table.js';
import type { DatabaseConnection, TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ConnectionFacade } from '../application/provider-accounts.js';
import type { ProviderAccountLifecycleFacade } from '../application/provider-account-lifecycle.js';
import type {
  MaintenanceAccount,
  MaintenanceConnections,
} from '../application/messagebox-maintenance.js';
import {
  providerAccounts as a,
  providerStopIntents as i,
} from './persistence/provider-accounts.table.js';

import type { NativeAccountBinding } from '../domain/provider-accounts.js';

function nativeFingerprint(native: NativeAccountBinding) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        native.connectorId,
        native.companyId,
        native.nativeAccountId,
        native.credentialRef,
        native.profile,
      ]),
    )
    .digest('hex');
}
async function matchingStop(
  db: DatabaseConnection,
  tenantId: string,
  key: Extract<MaintenanceAccount, { provider: 'whatsapp' }>,
) {
  const { accountId } = key;
  const [stop] = await db
    .select({ id: i.id })
    .from(i)
    .innerJoin(
      auth,
      and(
        eq(auth.tenantId, i.tenantId),
        eq(auth.accountId, i.accountId),
        eq(auth.accountGeneration, i.accountGeneration),
      ),
    )
    .innerJoin(
      a,
      and(eq(a.id, i.accountId), eq(a.tenantId, i.tenantId), eq(a.nativeBinding, i.nativeBinding)),
    )
    .where(
      and(
        eq(i.tenantId, tenantId),
        eq(i.accountId, accountId),
        eq(i.accountGeneration, key.generation),
        eq(i.state, 'completed'),
        eq(i.reason, 'disable'),
        sql`${auth.firstConnectedAt} = ${key.firstConnectedAt}::timestamptz`,
      ),
    );
  if (!stop) throw new DatabaseUnavailableError();
}
export function maintenanceConnections(
  runner: TransactionRunner,
  database: TenantDatabase,
  accounts: ConnectionFacade,
  lifecycle: ProviderAccountLifecycleFacade,
): MaintenanceConnections {
  return {
    async check(scope, proof, key) {
      const { tenantId } = scope;
      const { accountId } = key;
      const binding = runner.assertActive(scope, {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: accountId,
        mode: 'exclusive',
      });
      const account = requireAccount(
        await accounts.findAdministration(scope, proof, accountId),
        key,
      );
      const native = account.nativeBinding;
      const db = database.resolve(scope, binding);
      if (key.provider === 'whatsapp') {
        if (account.enabled || account.nativeConnected === true)
          throw new DatabaseUnavailableError();
        await requireStopped(lifecycle, scope, proof, key);
        await matchingStop(db, tenantId, key);
      } else if (!account.enabled || !account.nativeConnected) throw new DatabaseUnavailableError();
      const [row] = await db
        .select({
          cutoff: sql<
            string | null
          >`to_char(${a.acceptMessagesAfter} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        })
        .from(a)
        .where(and(eq(a.tenantId, tenantId), eq(a.id, accountId)));
      if (!row) throw new DatabaseUnavailableError();
      return {
        cutoff: row.cutoff,
        revision: account.resourceRevision,
        configVersion: account.configVersion,
        nativeId: native.nativeAccountId,
      };
    },
  };
}

async function requireStopped(
  lifecycle: ProviderAccountLifecycleFacade,
  scope: TransactionScope,
  proof: object,
  key: MaintenanceAccount,
) {
  const stop = await lifecycle.status(scope, proof, key.accountId);
  if (!stop.current || stop.state !== 'completed' || stop.accountGeneration !== key.generation)
    throw new DatabaseUnavailableError();
}

function requireAccount(
  account: Awaited<ReturnType<ConnectionFacade['findAdministration']>>,
  key: MaintenanceAccount,
) {
  if (!account?.nativeBinding || account.archived || account.provider !== key.provider)
    throw new DatabaseUnavailableError();
  if (
    account.accountGeneration !== key.generation ||
    nativeFingerprint(account.nativeBinding) !== key.bindingHash
  )
    throw new DatabaseUnavailableError();
  return { ...account, nativeBinding: account.nativeBinding };
}

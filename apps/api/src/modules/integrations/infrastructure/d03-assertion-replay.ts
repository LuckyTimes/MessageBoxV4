import { and, eq } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { DialogAssertionReplay } from '../domain/dialog-embed-api.js';
import { cabinetLaunches as launches } from './persistence/cabinet-sso.table.js';
import { d03AssertionReplays } from './persistence/dialog-embed-api.table.js';

// Existing cabinet rows remain authoritative tombstones even after code consumption or expiry.
export async function reserveD03Assertion(
  db: DatabaseConnection,
  tenantId: string,
  replay: DialogAssertionReplay,
): Promise<'fresh' | 'retry' | 'used'> {
  const historical = await db
    .select({ id: launches.id })
    .from(launches)
    .where(
      and(
        eq(launches.tenantId, tenantId),
        eq(launches.integrationId, replay.integrationId),
        eq(launches.jtiHash, replay.jtiHash),
      ),
    )
    .limit(1);
  if (historical.length !== 0) return 'used';

  const inserted = await db
    .insert(d03AssertionReplays)
    .values({ tenantId, ...replay })
    .onConflictDoNothing()
    .returning({ jtiHash: d03AssertionReplays.jtiHash });
  if (inserted.length === 1) return 'fresh';
  if (!replay.confirmationHash) return 'used';

  const [existing] = await db
    .select({ confirmationHash: d03AssertionReplays.confirmationHash })
    .from(d03AssertionReplays)
    .where(
      and(
        eq(d03AssertionReplays.tenantId, tenantId),
        eq(d03AssertionReplays.integrationId, replay.integrationId),
        eq(d03AssertionReplays.jtiHash, replay.jtiHash),
      ),
    );
  return existing?.confirmationHash === replay.confirmationHash ? 'retry' : 'used';
}

import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';

const storage = z.array(z.strictObject({ name: z.string(), readable: z.boolean() }));
const callTableNames = ['call_histories', 'call_history_receipts', 'call_history_revisions'];
export async function callHistoryStorage(db: DatabaseConnection): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT c.relname AS name, has_table_privilege(c.oid,'SELECT') AS readable
    FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='messaging' AND c.relname LIKE 'call%' AND c.relkind IN ('r','p','f')
    ORDER BY c.relname COLLATE "C"`);
  const parsed = storage.safeParse(result.rows);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const rows = parsed.data;
  if (rows.length === 0) return false;
  if (
    rows.length !== callTableNames.length ||
    rows.some((row, index) => row.name !== callTableNames[index] || !row.readable)
  )
    throw new DatabaseUnavailableError();
  return true;
}

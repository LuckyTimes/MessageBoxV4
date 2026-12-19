import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import { subjects } from './subjects.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { conversations } from './conversations.table.js';

type BindingTargetSnapshot = Readonly<{
  subject: typeof subjects.$inferSelect;
  active: typeof responsibilities.$inferSelect | undefined;
  accounts: readonly string[];
}>;

export async function bindingTargetSnapshots(
  db: DatabaseConnection,
  tenantId: string,
  ids: readonly string[],
): Promise<BindingTargetSnapshot[]> {
  const current = await db
    .select()
    .from(subjects)
    .where(and(eq(subjects.tenantId, tenantId), inArray(subjects.id, ids)));
  const active = await db
    .select()
    .from(responsibilities)
    .where(
      and(
        eq(responsibilities.tenantId, tenantId),
        inArray(responsibilities.subjectId, ids),
        isNull(responsibilities.endedAt),
      ),
    );
  const routes = await db
    .selectDistinct({ subjectId: conversations.subjectId, accountId: conversations.accountId })
    .from(conversations)
    .where(and(eq(conversations.tenantId, tenantId), inArray(conversations.subjectId, ids)));
  const responsibilitiesBySubject = new Map(active.map((row) => [row.subjectId, row]));
  const routesBySubject = Map.groupBy(routes, ({ subjectId }) => subjectId);
  return current.map((subject) => ({
    subject,
    active: responsibilitiesBySubject.get(subject.id),
    accounts: routesBySubject.get(subject.id)?.map(({ accountId }) => accountId) ?? [],
  }));
}

import { randomUUID } from 'node:crypto';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { CabinetState } from '../domain/cabinet-sso.js';
import { integrationChangeIntents } from './persistence/integration-admin.table.js';
export async function stageCabinetRevocation(
  db: DatabaseConnection,
  state: CabinetState,
  target: Readonly<{ kind: 'session' | 'lineage' | 'external'; key: string }>,
): Promise<void> {
  await db.insert(integrationChangeIntents).values({
    id: randomUUID(),
    tenantId: state.tenantId,
    integrationId: state.integrationId,
    actorId: state.userId,
    revision: state.integrationRevision,
    targetKind: target.kind,
    targetKey: target.key,
  });
}

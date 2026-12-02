import type { GroupCatalogEntry } from '../../application/groups-policy.js';
import type { groups } from './groups-policy.table.js';

export function mapGroupCatalogEntry(row: typeof groups.$inferSelect): GroupCatalogEntry {
  return Object.freeze({ id: row.id, name: row.name, configVersion: row.configVersion });
}

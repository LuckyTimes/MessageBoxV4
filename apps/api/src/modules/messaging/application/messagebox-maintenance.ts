import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { PurgeTarget } from '../domain/dialog-delete.js';
import type { TransactionScope } from '#platform/database/transaction-scope';

export type LegacyRoute = Readonly<{
  accountId: string;
  subjectId: string;
  operationId: string;
  generation: number;
  configVersion: number;
  cutoff: string;
}>;
export type MaintenanceMessage = Readonly<{
  id: string;
  conversationId: string;
  subjectId: string;
  attachmentIds: readonly string[];
}>;
export type LegacySelection = Readonly<{
  revision: string;
  messages: readonly MaintenanceMessage[];
  preserved: number;
  survivors: string;
}>;
export abstract class MaintenanceMessages {
  abstract select(scope: TransactionScope, key: LegacyRoute): Promise<LegacySelection>;
  abstract stage(
    scope: TransactionScope,
    key: LegacyRoute,
    revision: string,
    version: string,
  ): Promise<void>;
  abstract reconcile(
    scope: TransactionScope,
    key: LegacyRoute,
    version: string,
  ): Promise<{
    removed: number;
    survivors: string;
  }>;
  abstract telegram(
    scope: TransactionScope,
    accountId: string,
    peers: readonly string[],
    media: readonly string[],
  ): Promise<readonly MaintenanceMessage[]>;
}

export function archivedTarget(
  key: LegacyRoute,
  tenantId: string,
  subject: PurgeTarget['subject'],
  channel: { id: string; externalId: string },
): PurgeTarget {
  if (
    !subject.archived ||
    subject.kind !== 'conversation' ||
    subject.dialogGeneration <= 0 ||
    subject.version <= 0
  )
    throw new DatabaseUnavailableError();
  return {
    tenantId,
    subject,
    channels: [
      {
        accountId: key.accountId,
        conversationId: channel.id,
        peerId: channel.externalId,
        accountGeneration: key.generation,
        accountConfigVersion: key.configVersion,
      },
    ],
  };
}

export function requireOwnedMedia(
  rows: readonly (MaintenanceMessage & { external: string | null; peer: string })[],
  count: number,
): void {
  if (
    rows.length !== count ||
    new Set(rows.map((v) => v.external)).size !== count ||
    !rows.every((row) => row.external?.startsWith(row.peer + ':') && row.attachmentIds.length > 0)
  )
    throw new DatabaseUnavailableError();
}

import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DeletionChannelRevision, DeletionSubjectSnapshot } from '../domain/dialog-delete.js';

export type PurgeChannel = DeletionChannelRevision & Readonly<{ peerId: string }>;
export type PurgeTarget = Readonly<{
  tenantId: string;
  subject: DeletionSubjectSnapshot;
  channels: readonly PurgeChannel[];
}>;
export type PurgeBoundary = Readonly<{
  id: string;
  subjectId: string;
  previousGeneration: number;
  dialogGeneration: number;
  subjectVersion: number;
  confirmationVersion: string;
  routeVersion: string;
}>;
export type PurgeMessageIdentity = Readonly<{
  kind: 'message';
  id: string;
  accountId: string;
  conversationId: string;
  externalId: string | null;
}>;
export type PurgeMessageInventory = Readonly<{
  revision: string;
  identities: readonly PurgeMessageIdentity[];
}>;

export interface DialogMessagePurgeParticipant {
  inspect(scope: TransactionScope, target: PurgeTarget): Promise<PurgeMessageInventory>;
  stage(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    inventory: PurgeMessageInventory,
  ): Promise<boolean>;
  reconciled(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
  ): Promise<boolean>;
}

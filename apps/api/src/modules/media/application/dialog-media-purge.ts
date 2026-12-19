import type { TransactionScope } from '#platform/database/transaction-scope';

export type MediaPurgeTarget = Readonly<{
  subjectId: string;
  generation: number;
  channels: readonly Readonly<{ accountId: string; conversationId: string }>[];
}>;
export type MediaPurgeSnapshot = Readonly<{ revision: string; cleanupRequired: boolean }>;
export abstract class DialogMediaPurge {
  abstract inspect(scope: TransactionScope, target: MediaPurgeTarget): Promise<MediaPurgeSnapshot>;
  abstract stage(
    scope: TransactionScope,
    target: MediaPurgeTarget,
    revision: string,
  ): Promise<boolean>;
}

import type { TransactionScope } from '#platform/database/transaction-scope';
import type { MaintenanceMessage } from '#modules/messaging';

export type MaintenanceFile = Readonly<{
  id: string;
  key: string;
  sha256: string;
  bytes: number;
}>;
export type MediaScope = Readonly<{ accountId: string; subjectId: string }>;
export abstract class MaintenanceMedia {
  abstract telegram(
    scope: TransactionScope,
    accountId: string,
    messages: readonly MaintenanceMessage[],
  ): Promise<void>;
  abstract files(
    scope: TransactionScope,
    key: MediaScope,
    messages: readonly MaintenanceMessage[],
  ): Promise<readonly MaintenanceFile[]>;
  abstract pending(scope: TransactionScope, key: MediaScope): Promise<readonly MaintenanceFile[]>;
  abstract invalidate(scope: TransactionScope, key: MediaScope, count: number): Promise<void>;
  abstract recover(scope: TransactionScope, key: MediaScope, count: number): Promise<void>;
}

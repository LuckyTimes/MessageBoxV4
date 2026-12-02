import type { TransactionScope } from '#platform/database/transaction-scope';

export interface HistoryAccount {
  readonly accountId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly name: string;
  readonly nativeIdentityFingerprint: string | null;
  readonly configVersion: number;
  readonly accountGeneration: number;
  readonly effectiveCutoff: string | null;
}
/** Internal metadata, never content permission or native connection credentials. */
export abstract class HistoryAccountsFacade {
  /** Caller derives IDs from owning rows and plans T10S plus each T20S before entering. */
  abstract read(
    scope: TransactionScope,
    input: Readonly<{ accountIds: readonly string[] }>,
  ): Promise<readonly HistoryAccount[]>;
  /** Full unread-list snapshot only; caller holds T10X throughout, never grants content access. */
  abstract readUnreadSnapshot(
    scope: TransactionScope,
    input: Readonly<{ accountIds: readonly string[] }>,
  ): Promise<readonly HistoryAccount[]>;
}

import type { TransactionScope } from '#platform/database/transaction-scope';

export type MaintenanceAccount = Readonly<
  {
    accountId: string;
    generation: number;
    bindingHash: string;
  } & ({ provider: 'whatsapp'; firstConnectedAt: string } | { provider: 'telegram' })
>;

export abstract class MaintenanceConnections {
  abstract check(
    scope: TransactionScope,
    proof: object,
    key: MaintenanceAccount,
  ): Promise<{
    cutoff: string | null;
    revision: number;
    configVersion: number;
    nativeId: string;
  }>;
}

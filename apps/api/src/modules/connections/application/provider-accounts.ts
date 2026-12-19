import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  AccountProvider,
  AccountMutation,
  AccountChange,
  ProviderAccount,
  AccountStopIntent,
} from '../domain/provider-accounts.js';

export type CreateProviderAccount = Readonly<{
  id: string;
  provider: AccountProvider;
  name: string;
}>;
export type AccountCatalogRequest = Readonly<{ limit: number; after?: string }>;
export type PolicyAccountFactsRequest = Readonly<{ accountIds: readonly string[] }>;
export type PolicyAccountFacts = Readonly<{
  accountId: string;
  tenantId: string;
  archived: boolean;
  configVersion: number;
  accountGeneration: number;
}>;
export type PolicyAccountFactsResult =
  | Readonly<{ status: 'found'; accounts: readonly PolicyAccountFacts[] }>
  | Readonly<{ status: 'missing' }>;

/** The caller generates and plans the account UUID; it is not accepted from a browser. */
export abstract class ProviderAccountRepository {
  abstract catalog(
    scope: TransactionScope,
    request: AccountCatalogRequest,
  ): Promise<readonly ProviderAccount[]>;
  /** Internal batches of at most 100 IDs; requires the live tenant-authority exclusive fence. */
  abstract findPolicyAccounts(
    scope: TransactionScope,
    request: PolicyAccountFactsRequest,
  ): Promise<PolicyAccountFactsResult>;

  abstract find(scope: TransactionScope, id: string): Promise<ProviderAccount | null>;
  abstract create(scope: TransactionScope, input: CreateProviderAccount): Promise<ProviderAccount>;
  abstract change(
    scope: TransactionScope,
    id: string,
    input: AccountMutation,
  ): Promise<AccountChange>;
  abstract pendingStops(scope: TransactionScope, id: string): Promise<readonly AccountStopIntent[]>;
}
/** Owning private facts are not content permission, a browser DTO or a DispatchPermit. */
export abstract class ConnectionFacade {
  abstract catalog(
    scope: TransactionScope,
    proof: unknown,
    request: AccountCatalogRequest,
  ): Promise<readonly ProviderAccount[]>;
  /** Resolve uses owning catalog facts under T10X and checks operator eligibility separately. */
  abstract catalogForResolve(
    scope: TransactionScope,
    request: AccountCatalogRequest,
  ): Promise<readonly ProviderAccount[]>;
  /** Internal batches of at most 100 IDs; requires the live tenant-authority exclusive fence. */
  abstract findPolicyAccounts(
    scope: TransactionScope,
    request: PolicyAccountFactsRequest,
  ): Promise<PolicyAccountFactsResult>;

  abstract findCurrent(scope: TransactionScope, id: string): Promise<ProviderAccount | null>;
  abstract findAdministration(
    scope: TransactionScope,
    proof: unknown,
    id: string,
  ): Promise<ProviderAccount | null>;
  abstract create(
    scope: TransactionScope,
    proof: unknown,
    input: CreateProviderAccount,
  ): Promise<ProviderAccount>;
  abstract change(
    scope: TransactionScope,
    proof: unknown,
    id: string,
    input: AccountMutation,
  ): Promise<AccountChange>;
  abstract pendingStops(
    scope: TransactionScope,
    proof: unknown,
    id: string,
  ): Promise<readonly AccountStopIntent[]>;
}

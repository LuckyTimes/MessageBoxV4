import type { SendEligibilitySnapshot } from '#modules/access';
import type { ProviderDirectResolveRoute } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  CanonicalDirectIdentity,
  ConversationResolveAccount,
  ConversationResolveCandidate,
} from '../domain/conversation-resolve.js';

export abstract class ConversationResolveStore {
  /** Internal discovery only. Re-read the same canonical key under the discovered subject fence. */
  abstract find(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<ConversationResolveCandidate | undefined>;
  abstract newSubjectIds(
    tenantId: string,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): readonly [string, ...string[]];
  abstract create(
    scope: TransactionScope,
    accountId: string,
    identity: CanonicalDirectIdentity,
  ): Promise<ConversationResolveCandidate | undefined>;
  abstract allows(
    scope: TransactionScope,
    proof: unknown,
    candidate: ConversationResolveCandidate,
  ): Promise<boolean>;
}

export type ResolveChannel = Readonly<{
  account: ConversationResolveAccount;
  route: ProviderDirectResolveRoute;
  accessRevision: number;
  accessConfigVersion: number;
}>;
export type ResolveAccountCandidate = Readonly<{
  name: string;
  route: ProviderDirectResolveRoute;
}>;

export abstract class ConversationResolveChannel {
  abstract tenantId(proof: unknown): string;
  abstract catalog(
    scope: TransactionScope,
    page: { limit: number; after?: string },
  ): Promise<{ candidates: readonly ResolveAccountCandidate[]; after: string | undefined }>;
  abstract eligible(
    scope: TransactionScope,
    proof: unknown,
    accountIds: readonly string[],
  ): Promise<SendEligibilitySnapshot>;
  abstract find(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<ResolveChannel | null>;
}

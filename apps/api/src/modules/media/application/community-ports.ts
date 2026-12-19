import type { WhatsAppCommunityObservation } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  CommunityMetadataUnavailable,
  CommunityObservation,
  CommunityRootBinding,
  CommunitySnapshot,
} from '../domain/communities.js';

type StockTree = Extract<WhatsAppCommunityObservation, { status: 'complete' }>;
type NativeSource = Pick<StockTree['provenance'], 'runtimeEpoch' | 'observationRevision'>;
export type StoredSnapshot = CommunitySnapshot & Readonly<{ provenance?: NativeSource }>;

type SnapshotPublication = Readonly<{ expectedGeneration: number; snapshot: StoredSnapshot }>;

export abstract class ScopedCommunitySnapshots {
  abstract forMember(
    scope: TransactionScope,
    account: CommunityRootBinding['account'],
    memberId: string,
  ): Promise<readonly StoredSnapshot[]>;
}

export abstract class CommunitySnapshots {
  // Latest complete generation for the stable tenant/account/root key, across revisions.
  abstract latest(
    scope: TransactionScope,
    root: CommunityRootBinding,
  ): Promise<StoredSnapshot | null>;
  // True also covers an identical verified replay. latest() then holds the committed generation in this scope.
  abstract publish(scope: TransactionScope, publication: SnapshotPublication): Promise<boolean>;
}

export type ProviderTree =
  | CommunityObservation
  | StockTree
  | Readonly<{ status: 'refused'; result: CommunityMetadataUnavailable }>;
export abstract class CommunityProvider {
  // The owning adapter verifies native provenance and normalizes expected outages.
  abstract observe(root: CommunityRootBinding, signal: AbortSignal): Promise<ProviderTree>;
}

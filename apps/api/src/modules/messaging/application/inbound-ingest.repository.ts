import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type {
  InboundBatch,
  InboundBatchView,
  InboundOrigin,
  InboxCommittedReadback,
  NativeInboundEnvelope,
} from '#modules/connections';
import type { AttachmentKind } from '#modules/media';
import type { CreationEvidence } from './inbound-creation.repository.js';
export type InboundTarget = Readonly<{
  subjectId: string;
  conversationId: string;
  messageId: string;
  accountId: string;
  generation: number;
  externalConversationId: string;
  externalMessageId: string;
}>;
export type InboundMediaBinding = Readonly<{
  mediaId: string;
  attachmentId: string;
  durableJobId: string;
  kind: AttachmentKind;
  target: InboundTarget;
  origin: InboundOrigin;
}>;
export type InboundClaim = Readonly<{
  id: string;
  sourceId: string;
  claimId: string;
  revision: number;
  leaseExpiresAt: string;
  cursor: string | null;
  checkpoint: string | null;
  replay: readonly string[] | null;
}>;
export type RecoverySource = Readonly<{ runtimeEpoch: string; workspaceRevision: number }>;
export type CommittedPageRecovery = Readonly<{
  eventIds: readonly string[];
  targets: readonly InboundTarget[];
  source: RecoverySource;
}>;
export type InboundWork = Readonly<{
  batch?: InboundBatch;
  storyAuthors?: ReadonlyMap<string, string>;
  view: InboundBatchView;
  claim: InboundClaim;
  targets: readonly InboundTarget[];
  locks: LockPlan;
  recovery?: CommittedPageRecovery;
  creations?: ReadonlyMap<string, CreationEvidence>;
}>;
export abstract class InboundIngestRepository {
  abstract release(
    scope: TransactionScope,
    work: InboundWork,
    acknowledged: boolean,
  ): Promise<void>;
  abstract claim(
    scope: TransactionScope,
    sourceId: string,
    origin: InboundOrigin,
  ): Promise<InboundClaim>;
  abstract plan(
    scope: TransactionScope,
    view: InboundBatchView,
    claim: InboundClaim,
    source: RecoverySource,
  ): Promise<InboundWork>;
  abstract persist(
    scope: TransactionScope,
    work: InboundWork,
    revalidate: () => Promise<void>,
  ): Promise<void>;
  abstract readback(
    scope: TransactionScope,
    work: InboundWork,
    revalidate: () => Promise<void>,
  ): Promise<InboxCommittedReadback>;
}
export type AcceptedInboundEvent = Readonly<{
  creation?: CreationEvidence;
  envelope: NativeInboundEnvelope;
  origin: InboundOrigin;
  target: InboundTarget;
}>;

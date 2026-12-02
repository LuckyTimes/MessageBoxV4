import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type {
  InboundBatchView,
  InboundOrigin,
  InboxCommittedReadback,
  NativeInboundEnvelope,
} from '#modules/connections';
import type { AttachmentKind } from '#modules/media';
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
}>;
export type InboundWork = Readonly<{
  view: InboundBatchView;
  claim: InboundClaim;
  targets: readonly InboundTarget[];
  locks: LockPlan;
}>;
export abstract class InboundIngestRepository {
  abstract release(scope: TransactionScope, work: InboundWork): Promise<void>;
  abstract claim(
    scope: TransactionScope,
    sourceId: string,
    origin: InboundOrigin,
  ): Promise<InboundClaim>;
  abstract plan(
    scope: TransactionScope,
    view: InboundBatchView,
    claim: InboundClaim,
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
  envelope: NativeInboundEnvelope;
  origin: InboundOrigin;
  target: InboundTarget;
}>;

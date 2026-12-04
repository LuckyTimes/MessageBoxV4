import type { MessagingInboxIssuer } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboundTarget } from './inbound-ingest.repository.js';

export type CapturedCut = Extract<
  Awaited<ReturnType<MessagingInboxIssuer['captureBoundary']>>,
  { status: 'captured' }
>;
export type CreationEvidence = Extract<
  Awaited<ReturnType<MessagingInboxIssuer['verifyCreation']>>,
  { status: 'after' }
>;
export type PurgedRoute = CapturedCut['binding']['route'];
export type CreationState = Readonly<{
  route: PurgedRoute;
  binding: CapturedCut['binding'] | null;
  cut: CapturedCut['cut'] | null;
  generation: number;
  archived: boolean;
}>;
export type MessageIdentity = Readonly<{
  eventId: string;
  connectorId: string;
  target: InboundTarget;
}>;

export abstract class InboundCreationRepository {
  abstract pending(
    scope: TransactionScope,
    source: Pick<CapturedCut['binding'], 'sourceId' | 'origin'>,
    boundaryId?: string,
  ): Promise<readonly PurgedRoute[]>;
  abstract captured(
    scope: TransactionScope,
    accountId: string,
    conversationIds: readonly string[],
  ): Promise<readonly CreationState[]>;
  abstract current(
    scope: TransactionScope,
    accountId: string,
    conversationId: string,
  ): Promise<CreationState | undefined>;
  abstract save(scope: TransactionScope, captured: CapturedCut): Promise<void>;
  abstract identity(
    scope: TransactionScope,
    identity: MessageIdentity,
  ): Promise<
    Readonly<{
      tombstoned: boolean;
      inbox: boolean;
      fingerprint: string | null;
      canonical: boolean;
      evidence: CreationEvidence | null;
    }>
  >;
  abstract reopen(scope: TransactionScope, state: CreationState): Promise<void>;
}

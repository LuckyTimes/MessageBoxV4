import type { TransactionScope } from '#platform/database/transaction-scope';

export interface RichContentPeerTarget {
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly expectedGeneration: number;
}

export interface RichContentPeer {
  readonly provider: 'whatsapp' | 'max';
  readonly nativeConversationId: string;
  readonly nativePeerId: string;
  readonly displayName: string;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
}

export abstract class RichContentPeerFacade {
  abstract find(
    scope: TransactionScope,
    plan: unknown,
    target: RichContentPeerTarget,
  ): Promise<RichContentPeer | null>;
}

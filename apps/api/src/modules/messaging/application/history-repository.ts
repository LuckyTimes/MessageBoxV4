import type {
  MessageBoxHistoryAuthor,
  MessageBoxHistorySender,
  MessageBoxHistoryContent,
} from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { HistoryOrderKey } from '../domain/history.js';
import type { HistoryCallLine } from './call-history.repository.js';

export interface HistorySubjectSnapshot {
  readonly subjectId: string;
  readonly currentGroupId: string | null;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly conversationAccountIds: readonly string[];
  readonly isArchived: boolean;
  readonly resource: object;
}
export interface HistoryCutoffAccount {
  readonly accountId: string;
  readonly effectiveCutoff: string;
}
export interface HistoryMessageQuery {
  readonly subjectId: string;
  readonly accounts: readonly HistoryCutoffAccount[];
  readonly boundary: HistoryOrderKey | null;
  readonly direction: 'older' | 'newer';
}
export interface HistoryServiceQuery extends HistoryMessageQuery {
  readonly floor: HistoryOrderKey | null;
  readonly limit: 1 | 51;
}
export interface HistoryProviderReadFact {
  readonly tenantId: string;
  readonly peerId: string;
  readonly nativeIdentityFingerprint: string;
  readonly maxMessageId: number;
  readonly observedAt: string;
}
export type HistoryAttachmentProof = Readonly<
  { attachmentIds: readonly string[] } & (
    { legacy: true } | { subjectId: string; dialogGeneration: number }
  )
>;
export interface HistoryMessageFact {
  readonly kind: 'message';
  readonly id: string;
  readonly orderKey: HistoryOrderKey;
  readonly occurredAt: string;
  readonly sessionId: string | null;
  readonly conversationId: string;
  readonly conversationKind: 'direct' | 'group' | 'channel' | 'unknown';
  readonly accountId: string;
  readonly externalMessageId: string | null;
  readonly source: 'local' | 'live' | 'history' | 'unknown';
  readonly direction: 'inbound' | 'outbound';
  readonly author: MessageBoxHistoryAuthor;
  readonly sender: MessageBoxHistorySender | null;
  readonly status: 'queued' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'unknown' | null;
  readonly content: MessageBoxHistoryContent;
  readonly attachmentIds: readonly string[];
  readonly attachmentBindingProof: HistoryAttachmentProof | null;
  readonly providerRead: HistoryProviderReadFact | null;
}
export interface HistoryServiceFact {
  readonly kind: 'session_started' | 'session_ended';
  readonly id: string;
  readonly orderKey: HistoryOrderKey;
  readonly occurredAt: string;
  readonly sessionId: string;
  readonly ownerUserId: string;
  readonly groupId: string;
  readonly actorUserId: string | null;
  readonly closeReason: string | null;
}
export interface HistoryReferenceQuery {
  readonly sticker?: Readonly<{ id: string; generation: number }>;
  readonly subjectId: string;
  readonly messageId: string;
  readonly accounts: readonly HistoryCutoffAccount[];
}
export abstract class HistoryRepository {
  abstract reference(
    scope: TransactionScope,
    plan: unknown,
    query: HistoryReferenceQuery,
  ): Promise<import('./message-resource-references.facade.js').OwningMessageReference | null>;
  abstract subject(
    scope: TransactionScope,
    plan: unknown,
    subjectId: string,
  ): Promise<HistorySubjectSnapshot | null>;
  abstract messages(
    scope: TransactionScope,
    plan: unknown,
    query: HistoryMessageQuery,
  ): Promise<readonly HistoryMessageFact[]>;
  abstract services(
    scope: TransactionScope,
    plan: unknown,
    query: HistoryServiceQuery,
  ): Promise<readonly HistoryServiceFact[]>;
}

type HistoryFact = HistoryMessageFact | HistoryServiceFact;
export type TimelineFact =
  | HistoryFact
  | {
      readonly kind: 'call';
      readonly line: HistoryCallLine;
      readonly orderKey: HistoryOrderKey;
    };

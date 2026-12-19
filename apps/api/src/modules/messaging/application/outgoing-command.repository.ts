import type { DeliverySessionReference } from '#modules/access';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DialogCommandIdentity } from '../domain/dialog-command.js';
import type {
  OutgoingCommand,
  OutgoingCommandResult,
  OutgoingMessageStatus,
} from '../domain/outgoing-command.js';

export interface OutgoingRoute {
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly kind: 'direct' | 'group' | 'channel' | 'unknown';
}
export interface OutgoingServerContext {
  readonly actorDisplayName: string | null;
  readonly sessionId: string;
  readonly groupId: string;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly accountGeneration: number;
  readonly accountConfigVersion: number;
  readonly consentId: string | null;
  readonly consentVersion: number | null;
  readonly consentAuthorityStamp: string | null;
}
export interface AcceptedOutgoingIntent {
  readonly originalSessionReference: DeliverySessionReference;
  readonly identity: DialogCommandIdentity;
  readonly command: OutgoingCommand;
  readonly requestHash: string;
  readonly result: OutgoingCommandResult;
  readonly outboxId: string;
  readonly changeIntentId: string;
  readonly context: OutgoingServerContext;
}
export interface OutgoingOutcomeQuery {
  readonly presentedOrigin?: DeliverySessionReference;
  readonly origin: OutgoingCommandResult;
  readonly accountId: string;
  readonly conversationId: string;
  readonly effectiveCutoff: string;
}
export interface CurrentOutgoingOutcome {
  readonly intentId: string;
  readonly messageId: string;
  readonly initialAttemptId: string;
  readonly currentAttemptId: string;
  readonly status: OutgoingMessageStatus;
}
/** Owning persistence in caller's genuine scope; no independent commit or provider I/O. */
export abstract class OutgoingCommandRepository {
  attachmentAccounts(
    _scope: TransactionScope,
    _command: OutgoingCommand,
  ): Promise<readonly string[]> {
    return Promise.reject(new DatabaseUnavailableError());
  }
  requireAttachmentBindings(
    _scope: TransactionScope,
    _input: Readonly<{
      command: OutgoingCommand;
      messageId: string;
      attachmentIds: readonly string[];
    }>,
  ): Promise<void> {
    return Promise.reject(new DatabaseUnavailableError());
  }
  abstract route(
    scope: TransactionScope,
    input: Pick<OutgoingRoute, 'subjectId' | 'accountId' | 'conversationId'>,
  ): Promise<OutgoingRoute | null>;
  abstract insert(scope: TransactionScope, input: AcceptedOutgoingIntent): Promise<void>;
  /** Plan is issued by AccessReadFacade; current/historical eligibility precedes projection. */
  abstract outcome(
    scope: TransactionScope,
    plan: unknown,
    query: OutgoingOutcomeQuery,
  ): Promise<CurrentOutgoingOutcome | null>;
}

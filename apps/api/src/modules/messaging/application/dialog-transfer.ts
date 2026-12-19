import type { LocalMutationHeaders } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { SessionTransition } from '../domain/dialog-sessions.js';
import type {
  ChannelSelection,
  ChannelConsent,
  ConsentReference,
} from '../domain/dialog-transfer.js';
import type { SessionState } from './session-state.facade.js';

export interface TransferCommand {
  readonly subjectId: string;
  readonly idempotencyKey: string;
  readonly expectedVersion: number;
  readonly expectedAssignmentVersion: number;
  readonly expectedGeneration: number;
  readonly targetGroupId: string;
}
export interface ConsentCommand extends ChannelSelection {
  readonly idempotencyKey: string;
}
export interface TransferState {
  readonly current: SessionState;
  readonly requiresAck: boolean;
  readonly targets: readonly Readonly<{ id: string; name: string }>[];
  readonly candidates: readonly Readonly<{
    conversationId: string;
    accountId: string;
    isOriginal: boolean;
  }>[];
}
export type TransferResponse =
  | Readonly<{ status: 'access_revoked' }>
  | Readonly<{
      status: 'transferred';
      outcome: Readonly<{ subjectId: string; version: number }>;
      current: SessionState;
    }>;
export interface ConsentResponse extends ConsentReference {
  readonly assignmentVersion: number;
  readonly accountId: string;
}
export abstract class DialogTransferFacade {
  abstract executeInScope(
    scope: TransactionScope,
    context: object,
    input: TransferCommand,
  ): Promise<TransferResponse>;
  abstract execute(
    headers: LocalMutationHeaders,
    input: TransferCommand,
  ): Promise<TransferResponse>;
}
export abstract class ConfirmChannelConsentFacade {
  abstract execute(headers: LocalMutationHeaders, input: ConsentCommand): Promise<ConsentResponse>;
}
export abstract class TransferStateFacade {
  abstract discoverInScope(
    scope: TransactionScope,
    context: object,
    subjectId: string,
  ): Promise<readonly string[]>;
  abstract executeInScope(
    scope: TransactionScope,
    context: object,
    input: Readonly<{ subjectId: string; accountIds: readonly string[] }>,
  ): Promise<TransferState>;

  abstract execute(proof: unknown, subjectId: string): Promise<TransferState>;
}
export type DirectCallPeer = Readonly<{ kind: 'direct'; externalId: string }>;
export type CallPeerRequest = ChannelSelection &
  Partial<ConsentReference> &
  (
    | Readonly<{ direction: 'outgoing' }>
    | Readonly<{
        direction: 'incoming';
        /** External conversation ID reported by the selected native account. */
        observed: Readonly<{ tenantId: string; accountId: string; externalId: string }>;
      }>
  );
/** Requires the caller's genuine T10 shared/T20 selected-account shared/T30 exclusive scope; never issues a dispatch permit. */
export abstract class ChannelConsentFacade {
  abstract requireCurrent(
    scope: TransactionScope,
    context: unknown,
    input: ChannelSelection & Partial<ConsentReference>,
  ): Promise<void>;
  /** Read-only route, bound to an opaque Messaging reference in this scope. */
  abstract requireCallReadTarget(
    scope: TransactionScope,
    reference: object,
    selection: ChannelSelection,
  ): Promise<DirectCallPeer>;
  abstract requireCurrentCallPeer(
    scope: TransactionScope,
    context: unknown,
    input: CallPeerRequest,
  ): Promise<DirectCallPeer>;
}
export interface TransferRoute {
  readonly conversationId: string;
  readonly accountId: string;
  readonly isOriginal: boolean;
}
export interface LoadedTransferData {
  readonly kind: 'contact' | 'conversation';
  readonly requiresAck: boolean;
  readonly routes: readonly TransferRoute[];
}
export abstract class DialogTransferRepository {
  abstract load(
    scope: TransactionScope,
    subjectId: string,
    assignmentVersion: number,
  ): Promise<LoadedTransferData>;
  abstract findDirectCallPeer(
    scope: TransactionScope,
    selection: ChannelSelection,
  ): Promise<DirectCallPeer | null>;
  abstract stage(scope: TransactionScope, transition: SessionTransition): Promise<void>;
  abstract consent(
    scope: TransactionScope,
    subjectId: string,
    actorId: string,
  ): Promise<ChannelConsent | null>;
  abstract saveConsent(scope: TransactionScope, consent: ChannelConsent): Promise<void>;
}

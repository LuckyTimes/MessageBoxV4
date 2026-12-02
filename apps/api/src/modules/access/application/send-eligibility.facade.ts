import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  SubjectAccessFacts,
  SendAccountFacts,
  TransferReplyFacts,
  ResponsibilityAccessFacts,
} from '../domain/access-policy.js';
export interface CurrentSendAccountFlags {
  readonly tenantId: string;
  readonly accountId: string;
  readonly enabled: boolean;
  readonly archived: boolean;
  readonly nativeConnected: boolean | null;
}
export interface SendAccountFactsRequest {
  readonly accountIds: readonly string[];
}
/** A fixed owning Connections participant, not a plugin or authorization issuer. */
export interface SendAccountFactsProducer {
  find(
    scope: TransactionScope,
    input: SendAccountFactsRequest,
  ): Promise<readonly CurrentSendAccountFlags[]>;
}
export abstract class SendAccountFactsRegistration {
  abstract registerProducer(producer: SendAccountFactsProducer): void;
}
export interface SendEligibilitySnapshot {
  readonly accountIds: readonly string[];
  readonly accessRevision: number;
  readonly accessConfigVersion: number;
}
export interface ReplyPolicyRequest {
  readonly subjectFacts: SubjectAccessFacts;
  readonly linkedAccount: Pick<
    SendAccountFacts,
    'tenantId' | 'subjectId' | 'conversationId' | 'accountId'
  >;
  readonly originalReplyFacts: TransferReplyFacts | null;
  readonly activeResponsibility: ResponsibilityAccessFacts | null;
}
export interface ReplyPolicyDecision {
  readonly eligible: boolean;
  readonly accessRevision: number;
  readonly accessConfigVersion: number;
}
/** Data-only current policy projections. No command, credential or DispatchPermit.
 * Messaging inputs are trusted scoped policy data, not proofs. The future owning
 * reply workflow must obtain/revalidate the real original message/account linkage,
 * responsibility, scope, lifecycle and dispatch authority before any effect.
 */
export abstract class SendEligibilityFacade {
  abstract candidates(
    scope: TransactionScope,
    context: unknown,
    input: SendAccountFactsRequest,
  ): Promise<SendEligibilitySnapshot>;
  abstract replyPolicy(
    scope: TransactionScope,
    context: unknown,
    input: ReplyPolicyRequest,
  ): Promise<ReplyPolicyDecision>;
}

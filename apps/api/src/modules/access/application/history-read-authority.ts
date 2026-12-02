import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope } from '#platform/database/transaction-scope';

export interface HistoryReadResourceFacts {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly subjectId: string;
  readonly currentGroupId: string | null;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly isArchived: boolean;
  readonly conversationAccountIds: readonly string[];
}
export interface HistoryReadResourceIssuer {
  issue(scope: TransactionScope, facts: HistoryReadResourceFacts): object;
}
export interface HistoryReadResourceProducer {
  bindIssuer(issuer: HistoryReadResourceIssuer): void;
}
/** Once-bound owning reader supplies real facts while T10S/T30S make them stable. */
export abstract class HistoryReadResourceRegistration {
  abstract registerProducer(producer: HistoryReadResourceProducer): void;
}
export interface CheckedHistoryReadPermission {
  readonly purpose: 'history_read';
  readonly actorUserId: string;
  readonly resource: HistoryReadResourceFacts;
}
/** Read-only subject authority. This can never authorize a session/message mutation. */
export abstract class HistoryReadAuthorityFacade {
  abstract authorize(scope: TransactionScope, plan: unknown, resource: unknown): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedHistoryReadPermission>;
}
export class HistoryReadResourceUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('History is unavailable');
  }
}

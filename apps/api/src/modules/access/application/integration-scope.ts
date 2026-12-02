import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  IntegrationScopeRequest,
  IntegrationScopeState,
} from '../domain/integration-scope.js';

export type {
  IntegrationScopeRequest,
  IntegrationScopeState,
  IntegrationPurpose,
  IntegrationOperation,
} from '../domain/integration-scope.js';
export interface IntegrationScopeIssuer {
  issue(scope: TransactionScope, reference: string, state: IntegrationScopeState): object;
}
/**
 * Startup-only owner; requireCurrent reads authoritative state under the same T10
 * fence. Integration/mapping/session writers must take its exclusive counterpart.
 * This port restricts a genuinely admitted operation; it never admits a principal.
 */
export interface IntegrationScopeProducer {
  bindIssuer(issuer: IntegrationScopeIssuer): void;
  requireCurrent(scope: TransactionScope, reference: string): Promise<IntegrationScopeState>;
}
export interface IntegrationAssociationState {
  /** Omitted only by the existing mark-read producer; never interpreted as media. */
  readonly operation?: 'subject_mark_read' | 'media_upload' | 'media_attach';
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly subjectId: string;
  readonly sessionId: string;
  readonly dialogGeneration: number;
  readonly assignmentVersion: number;
  readonly messageIds: readonly string[];
}
export interface IntegrationAssociationIssuer {
  issue(scope: TransactionScope, reference: string, state: IntegrationAssociationState): object;
}
/** Issuer remains private to the fixed owning adapter, after actual association queries. */
export interface IntegrationAssociationProducer {
  bindIssuer(issuer: IntegrationAssociationIssuer): void;
  requireCurrent(scope: TransactionScope, reference: string): Promise<IntegrationAssociationState>;
}
export abstract class IntegrationScopeRegistration {
  abstract registerProducer(producer: IntegrationScopeProducer): void;
  abstract registerAssociationProducer(producer: IntegrationAssociationProducer): void;
}
export interface IntegrationAuthorityProofs {
  readonly readPlan: unknown;
  readonly resourcePermission: unknown;
  readonly associationProof?: unknown;
}
export interface CheckedIntegrationScope {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly operation: IntegrationScopeRequest['operation'];
  readonly subjectId: string;
  readonly integration: IntegrationScopeState;
}
/** Additional restriction only; caller still performs owning CAS/effect/commit checks. */
export abstract class IntegrationScopeFacade {
  abstract authorize(
    scope: TransactionScope,
    integrationProof: unknown,
    request: IntegrationScopeRequest,
    authority: IntegrationAuthorityProofs,
  ): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedIntegrationScope>;
}

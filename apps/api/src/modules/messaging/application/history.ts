import type { IntegrationScopeState, CheckedAccessReadPlan } from '#modules/access';
import type { MessageBoxHistoryResponse, MessageBoxHistoryResponseWithCalls } from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { HistorySubjectSnapshot } from './history-repository.js';
import { DomainError } from '#shared/domain/domain-error';
import type { HistoryContinuation } from '../domain/history.js';

/** Server-derived current context, never request claims or a substitute for authorization. */
export interface HistoryCursorContext {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly subjectId: string;
  readonly authenticationPurpose: 'local_cookie' | 'full_iframe' | 'dialog_iframe';
  readonly accessRevision: number;
  readonly lifecycleRevision: number;
  readonly membershipRevision: string;
  readonly credentialRevision: string;
  readonly authRevision: string;
  readonly subjectVersion: number;
  readonly dialogGeneration: number;
  readonly messenger: 'telegram' | 'whatsapp' | 'max' | null;
  readonly includeCalls: boolean;
  readonly authorityDigest?: string;
}
export abstract class HistoryCursorCodec {
  abstract assertAvailable(): void;
  abstract encode(context: HistoryCursorContext, state: HistoryContinuation): string;
  abstract decode(context: HistoryCursorContext, token: string): HistoryContinuation;
}
export class InvalidHistoryCursorError extends DomainError {
  readonly code = 'INVALID_CURSOR';
  readonly kind = 'validation';
  constructor() {
    super('Invalid history cursor');
  }
}
export class ExpiredHistoryCursorError extends DomainError {
  readonly code = 'CURSOR_EXPIRED';
  readonly kind = 'conflict';
  constructor() {
    super('History context changed. Refresh the dialogue.');
  }
}
export class HistoryCursorUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('History cursors are unavailable');
  }
}

export interface HistoryAccountAuthority {
  readonly accountId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly configVersion: number;
  readonly accountGeneration: number;
  readonly effectiveCutoff: string | null;
}
export interface HistoryAccountFacts extends HistoryAccountAuthority {
  readonly name: string;
  readonly nativeIdentityFingerprint: string | null;
}
export interface HistoryAuthorityFacts {
  readonly integration: IntegrationScopeState | null;
  readonly role: 'tenant_admin' | 'supervisor' | 'manager';
  readonly configVersion: number;
  readonly assignmentVersion: number;
  readonly accounts: readonly HistoryAccountAuthority[];
}
export interface HistoryReadQuery {
  readonly subjectId: string;
  readonly messenger: 'telegram' | 'whatsapp' | 'max' | null;
  readonly includeCalls: boolean;
  readonly cursor: string | null;
  readonly direction: 'older' | 'newer' | null;
}
export class HistoryResourceUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('History is unavailable');
  }
}

export interface HistoryReadCheckpointFacts {
  readonly plan: object;
  readonly current: CheckedAccessReadPlan;
  readonly role: HistoryAuthorityFacts['role'];
  readonly subject: HistorySubjectSnapshot;
  readonly integration: IntegrationScopeState | null;
}
export abstract class HistoryReadCheckpoint {
  abstract revalidate(
    scope: TransactionScope,
    authorization: object,
  ): Promise<HistoryReadCheckpointFacts>;
}
export interface HistoryContextInput {
  readonly context: Omit<HistoryCursorContext, 'authorityDigest'>;
  readonly authority: HistoryAuthorityFacts;
}
export abstract class HistoryContextFactory {
  abstract create(
    input: HistoryContextInput,
  ): HistoryCursorContext & Readonly<{ authorityDigest: string }>;
}
export interface HistoryIntegratedRead {
  readonly query: HistoryReadQuery;
  readonly integrationProof: unknown;
}
/** No caller purpose flag: integrated reads always require a genuine current scope proof. */
export abstract class HistoryFacade {
  abstract execute(proof: unknown, query: HistoryReadQuery): Promise<MessageBoxHistoryResponse>;
  abstract executeInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<MessageBoxHistoryResponse>;
  abstract executeWithCallsInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<MessageBoxHistoryResponseWithCalls>;
  /** Discovery is data only; the caller replans a fresh scope and obtains fresh scope-bound proofs. */
  abstract discoverInScope(
    scope: TransactionScope,
    context: unknown,
    input: HistoryIntegratedRead,
  ): Promise<readonly string[]>;
}
export class HistoryCallHistoryUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Call history is unavailable');
  }
}

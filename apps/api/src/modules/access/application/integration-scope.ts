import type { DialogEmbedFacade } from '#modules/integrations';
import type { AppConfig } from '#platform/config/app-config';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { AccessReadFacade } from './access-read-plan.js';
import { AccessDeniedError } from './access-policy.js';
import {
  permitsDialogCallMediaRequest,
  type DialogCallMediaRequest,
} from '../domain/integration-scope.js';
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
  abstract forDialogCallMedia(sources: DialogCallMediaSources): DialogCallMediaScope;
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

type MediaSession = Awaited<ReturnType<typeof currentDialogSession>>;
type CheckedDialogCallMedia = Readonly<
  Omit<MediaSession, 'loginSessionHash'> & {
    operation: 'call_media';
    purpose: 'dialog_iframe';
    callId: string;
    sessionId: string;
    origin: string;
  }
>;

type MediaCall = Readonly<{
  id: string;
  tenantId: string;
  subjectId: string;
  accountId: string;
  owner: Readonly<{
    tenantId: string;
    actorId: string;
    authKind: string;
    loginSessionHash: string;
    sessionId: string;
  }>;
}>;

export interface DialogCallMediaSources {
  readonly dialog: DialogEmbedFacade;
  readonly config: AppConfig;
  /** Calls supplies the live call after checking its current channel and responsibility in this scope. */
  requireCall(
    scope: TransactionScope,
    proof: unknown,
    callId: string,
  ): Promise<Readonly<{ call: MediaCall; readPlan: unknown }>>;
}

async function currentDialogSession(
  dialog: DialogEmbedFacade,
  scope: TransactionScope,
  proof: unknown,
  request: DialogCallMediaRequest,
) {
  const state = await dialog.current(scope, proof, 'call_media');
  if (state.subjectId !== request.subjectId || state.scopeRevision !== request.scopeRevision)
    throw new AccessDeniedError();
  return state;
}

function sameMediaOwner(
  state: MediaSession,
  call: MediaCall,
  request: DialogCallMediaRequest,
): boolean {
  const owner = call.owner;
  return (
    call.id === request.callId &&
    call.subjectId === state.subjectId &&
    call.tenantId === state.tenantId &&
    owner.tenantId === state.tenantId &&
    owner.authKind === 'dialog_iframe' &&
    owner.actorId === state.actorId &&
    owner.loginSessionHash === state.loginSessionHash &&
    owner.sessionId === request.sessionId
  );
}

/** Bind server dependencies once. Reacquire current authority inside each D05 transaction, including active use. */
export class DialogCallMediaScope {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly reads: AccessReadFacade,
    private readonly sources: DialogCallMediaSources,
  ) {}

  async requireCurrent(
    scope: TransactionScope,
    proof: unknown,
    input: DialogCallMediaRequest,
  ): Promise<CheckedDialogCallMedia> {
    const request = Object.freeze({ ...input });
    const origin = this.sources.config.localAuthPublicOrigin;
    if (!origin?.startsWith('https://') || request.origin !== origin) throw new AccessDeniedError();
    if (!permitsDialogCallMediaRequest(request)) throw new AccessDeniedError();
    const before = await currentDialogSession(this.sources.dialog, scope, proof, request);
    await this.requireCurrentCall(scope, proof, request, before);
    const state = await currentDialogSession(this.sources.dialog, scope, proof, request);
    if (state.loginSessionHash !== before.loginSessionHash) throw new AccessDeniedError();
    return Object.freeze({
      operation: 'call_media' as const,
      purpose: 'dialog_iframe' as const,
      tenantId: state.tenantId,
      actorId: state.actorId,
      dialogSessionId: state.dialogSessionId,
      subjectId: state.subjectId,
      scopeRevision: state.scopeRevision,
      callId: request.callId,
      sessionId: request.sessionId,
      origin,
      expiresAt: state.expiresAt,
    });
  }

  private async requireCurrentCall(
    scope: TransactionScope,
    proof: unknown,
    request: DialogCallMediaRequest,
    before: MediaSession,
  ): Promise<void> {
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: before.subjectId,
      mode: 'exclusive',
    });
    const { call, readPlan } = await this.sources.requireCall(scope, proof, request.callId);
    if (!sameMediaOwner(before, call, request)) throw new AccessDeniedError();
    this.runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: call.accountId,
      mode: 'exclusive',
    });
    const actor = await this.reads.revalidate(scope, readPlan);
    if (actor.tenantId !== before.tenantId || actor.actorUserId !== before.actorId)
      throw new AccessDeniedError();
  }
}

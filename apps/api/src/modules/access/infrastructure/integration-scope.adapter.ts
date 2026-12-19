import { HistoryReadAuthorityFacade } from '../application/history-read-authority.js';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextUnavailableError, AccessDeniedError } from '../application/access-policy.js';
import { AccessReadFacade } from '../application/access-read-plan.js';
import {
  SessionResourceAuthorityFacade,
  SessionResourceUnavailableError,
} from '../application/session-resource-authority.js';
import {
  DialogCallMediaScope,
  type DialogCallMediaSources,
  IntegrationScopeFacade,
  type IntegrationScopeRegistration,
  type IntegrationScopeProducer,
  type IntegrationAssociationProducer,
  type IntegrationAssociationState,
  type IntegrationAuthorityProofs,
  type CheckedIntegrationScope,
  type IntegrationScopeRequest,
  type IntegrationScopeState,
} from '../application/integration-scope.js';
import {
  permitsIntegrationRequest,
  sameIntegrationState,
  snapshotIntegrationRequest,
  snapshotIntegrationState,
} from '../domain/integration-scope.js';

interface ProofEntry<T> {
  readonly scope: TransactionScope;
  readonly reference: string;
  readonly state: T;
}
interface PermissionEntry {
  readonly scope: TransactionScope;
  readonly proof: object;
  readonly request: IntegrationScopeRequest;
  readonly authority: IntegrationAuthorityProofs;
}
function objectProof(proof: unknown): object {
  if (typeof proof !== 'object' || proof === null) throw new AccessDeniedError();
  return proof;
}
function snapshotAssociation(state: IntegrationAssociationState): IntegrationAssociationState {
  return Object.freeze({
    operation: state.operation ?? 'subject_mark_read',
    tenantId: state.tenantId,
    actorUserId: state.actorUserId,
    subjectId: state.subjectId,
    sessionId: state.sessionId,
    dialogGeneration: state.dialogGeneration,
    assignmentVersion: state.assignmentVersion,
    messageIds: Object.freeze([...state.messageIds]),
  });
}
@Injectable()
export class CurrentIntegrationScope
  extends IntegrationScopeFacade
  implements IntegrationScopeRegistration
{
  private producer: IntegrationScopeProducer | undefined;
  private associations: IntegrationAssociationProducer | undefined;
  private readonly proofs = new WeakMap<object, ProofEntry<IntegrationScopeState>>();
  private readonly associationProofs = new WeakMap<
    object,
    ProofEntry<IntegrationAssociationState>
  >();
  private readonly latest = new WeakMap<TransactionScope, Map<string, object>>();
  private readonly permissions = new WeakMap<object, PermissionEntry>();
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly reads: AccessReadFacade,
    private readonly resources: SessionResourceAuthorityFacade,
    private readonly history: HistoryReadAuthorityFacade,
  ) {
    super();
  }
  forDialogCallMedia(sources: DialogCallMediaSources): DialogCallMediaScope {
    return new DialogCallMediaScope(this.transactions, this.reads, sources);
  }
  registerProducer(producer: IntegrationScopeProducer): void {
    if (this.producer) throw new AccessDeniedError();
    this.producer = producer;
    producer.bindIssuer(
      Object.freeze({
        issue: (scope: TransactionScope, reference: string, state: IntegrationScopeState): object =>
          this.issue(scope, reference, state),
      }),
    );
  }
  registerAssociationProducer(producer: IntegrationAssociationProducer): void {
    if (this.associations) throw new AccessDeniedError();
    this.associations = producer;
    producer.bindIssuer(
      Object.freeze({
        issue: (
          scope: TransactionScope,
          reference: string,
          state: IntegrationAssociationState,
        ): object => this.issueAssociation(scope, reference, state),
      }),
    );
  }
  private issue(scope: TransactionScope, reference: string, state: IntegrationScopeState): object {
    this.assertScope(scope);
    if (!reference || state.tenantId !== scope.tenantId) throw new AccessDeniedError();
    const proof = Object.freeze({});
    this.proofs.set(
      proof,
      Object.freeze({ scope, reference, state: snapshotIntegrationState(state) }),
    );
    let current = this.latest.get(scope);
    if (!current) {
      current = new Map();
      this.latest.set(scope, current);
    }
    current.set(reference, proof);
    return proof;
  }
  private issueAssociation(
    scope: TransactionScope,
    reference: string,
    state: IntegrationAssociationState,
  ): object {
    this.assertScope(scope, state.subjectId);
    if (!reference || state.tenantId !== scope.tenantId) throw new AccessDeniedError();
    const proof = Object.freeze({});
    this.associationProofs.set(
      proof,
      Object.freeze({ scope, reference, state: snapshotAssociation(state) }),
    );
    return proof;
  }
  async authorize(
    scope: TransactionScope,
    integrationProof: unknown,
    request: IntegrationScopeRequest,
    authority: IntegrationAuthorityProofs,
  ): Promise<object> {
    const entry = Object.freeze({
      scope,
      proof: objectProof(integrationProof),
      request: snapshotIntegrationRequest(request),
      authority: Object.freeze({ ...authority }),
    });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }
  async revalidate(scope: TransactionScope, permission: unknown): Promise<CheckedIntegrationScope> {
    const entry = this.permissions.get(objectProof(permission));
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }
  private integration(scope: TransactionScope, proof: object): ProofEntry<IntegrationScopeState> {
    this.assertScope(scope);
    const entry = this.proofs.get(proof);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    if (this.latest.get(scope)?.get(entry.reference) !== proof) throw new AccessDeniedError();
    return entry;
  }
  private async check(entry: PermissionEntry): Promise<CheckedIntegrationScope> {
    const producer = this.producer;
    if (!producer) throw new AccessContextUnavailableError();
    const proof = this.integration(entry.scope, entry.proof);
    const current = snapshotIntegrationState(
      await producer.requireCurrent(entry.scope, proof.reference),
    );
    if (!sameIntegrationState(proof.state, current)) throw new AccessDeniedError();
    if (!permitsIntegrationRequest(current, entry.request, Date.now()))
      throw new AccessDeniedError();
    await this.checkAuthority(entry, current);
    await this.checkAssociation(entry);
    const final = snapshotIntegrationState(
      await producer.requireCurrent(entry.scope, proof.reference),
    );
    if (!sameIntegrationState(current, final)) throw new AccessDeniedError();
    await this.checkAuthority(entry, final);
    this.integration(entry.scope, entry.proof);
    if (!permitsIntegrationRequest(final, entry.request, Date.now())) throw new AccessDeniedError();
    this.assertScope(
      entry.scope,
      entry.request.subjectId,
      ['history_read', 'media_read'].includes(entry.request.operation) ? 'shared' : 'exclusive',
    );
    return Object.freeze({
      tenantId: entry.scope.tenantId,
      actorUserId: final.mappedUserId,
      operation: entry.request.operation,
      subjectId: entry.request.subjectId,
      integration: final,
    });
  }
  private async checkAuthority(
    entry: PermissionEntry,
    integration: IntegrationScopeState,
  ): Promise<void> {
    const plan = await this.reads.revalidate(entry.scope, entry.authority.readPlan);
    if (plan.tenantId !== integration.tenantId || plan.actorUserId !== integration.mappedUserId)
      throw new AccessDeniedError();
    const request = entry.request;
    if (request.operation === 'history_read') {
      await this.checkHistory(entry, plan.actorUserId);
      return;
    }
    if (request.operation === 'session_replay' || request.operation === 'media_read') {
      const replay = await this.resources.revalidateReplay(
        entry.scope,
        entry.authority.resourcePermission,
      );
      if (replay.actorUserId !== plan.actorUserId) throw new AccessDeniedError();
      if (replay.resource.subjectId !== request.subjectId)
        throw new SessionResourceUnavailableError();
      return;
    }
    await this.checkMutation(entry, plan.actorUserId);
  }
  private async checkMutation(entry: PermissionEntry, actorUserId: string): Promise<void> {
    const request = entry.request;
    const mutation = await this.resources.revalidate(
      entry.scope,
      entry.authority.resourcePermission,
    );
    const action = request.operation === 'subject_mark_read' ? 'mark_read' : request.operation;
    if (mutation.action !== action || mutation.actorUserId !== actorUserId)
      throw new AccessDeniedError();
    if (mutation.resource.subjectId !== request.subjectId)
      throw new SessionResourceUnavailableError();
  }
  private async checkHistory(entry: PermissionEntry, actorUserId: string): Promise<void> {
    const permission = await this.history.revalidate(
      entry.scope,
      entry.authority.resourcePermission,
    );
    if (permission.actorUserId !== actorUserId) throw new AccessDeniedError();
    if (permission.resource.subjectId !== entry.request.subjectId)
      throw new SessionResourceUnavailableError();
  }
  private async checkAssociation(entry: PermissionEntry): Promise<void> {
    if (['session_replay', 'history_read', 'media_read'].includes(entry.request.operation)) return;
    const producer = this.associations;
    if (!producer) throw new AccessContextUnavailableError();
    const proof = this.associationProofs.get(objectProof(entry.authority.associationProof));
    if (proof?.scope !== entry.scope) throw new AccessDeniedError();
    const current = snapshotAssociation(
      await producer.requireCurrent(entry.scope, proof.reference),
    );
    if (JSON.stringify(current) !== JSON.stringify(proof.state)) throw new AccessDeniedError();
    const permission = await this.resources.revalidate(
      entry.scope,
      entry.authority.resourcePermission,
    );
    const facts = permission.resource;
    const expected = {
      operation: entry.request.operation,
      tenantId: entry.scope.tenantId,
      actorUserId: permission.actorUserId,
      subjectId: facts.subjectId,
      sessionId: facts.activeSession?.id,
      dialogGeneration: facts.dialogGeneration,
      assignmentVersion: facts.assignmentVersion,
      messageIds: [...entry.request.messageIds],
    };
    if (JSON.stringify(current) !== JSON.stringify(expected))
      throw new SessionResourceUnavailableError();
    this.assertScope(entry.scope, entry.request.subjectId);
  }
  private assertScope(
    scope: TransactionScope,
    subjectId?: string,
    subjectMode: 'shared' | 'exclusive' = 'exclusive',
  ): void {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (subjectId !== undefined)
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: subjectId,
        mode: subjectMode,
      });
  }
}

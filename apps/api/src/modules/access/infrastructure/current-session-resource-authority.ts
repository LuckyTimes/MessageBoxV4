import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError } from '../application/access-policy.js';
import { AccessReadFacade } from '../application/access-read-plan.js';
import {
  SessionResourceAuthorityFacade,
  SessionResourceUnavailableError,
  requireReplayVersion,
  type ReplayRequest,
  snapshotFacts,
  snapshotRequest,
  transferStateReadRevision,
  type CheckedSessionReplayPermission,
  type ResumeReplayRequest,
  type SessionResourceRegistration,
  type SessionResourceIssuer,
  type SessionResourceProducer,
  type SessionResourceFacts,
  type SessionResourceRequest,
  type CheckedSessionResourcePermission,
} from '../application/session-resource-authority.js';

import { GroupCatalogRepository } from '../application/groups-policy.js';
import {
  canAccess,
  claimGroups,
  requireAction,
  consentAuthorityStamp,
} from './session-resource-policy.js';

import { requireBinding } from './binding-resource-policy.js';

interface ResourceEntry {
  readonly scope: TransactionScope;
  readonly facts: SessionResourceFacts;
}
interface ResourceProofEntry {
  readonly scope: TransactionScope;
  readonly resource: object;
  readonly plan: object;
}
interface ReplayEntry extends ResourceProofEntry {
  readonly request: ReplayRequest;
}
interface TransferReadEntry extends ResourceProofEntry {
  readonly revision: string;
}
interface PermissionEntry extends ResourceProofEntry {
  readonly request: SessionResourceRequest;
}
@Injectable()
export class CurrentSessionResourceAuthority
  extends SessionResourceAuthorityFacade
  implements SessionResourceRegistration
{
  private registered = false;
  private readonly resources = new WeakMap<object, ResourceEntry>();
  private readonly latest = new WeakMap<TransactionScope, Map<string, object>>();
  private readonly permissions = new WeakMap<object, PermissionEntry>();
  private readonly replays = new WeakMap<object, ReplayEntry>();
  private readonly transferReads = new WeakMap<object, TransferReadEntry>();
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly reads: AccessReadFacade,
    private readonly groups: GroupCatalogRepository,
  ) {
    super();
  }

  currentSendResource(scope: TransactionScope, resource: unknown): SessionResourceFacts {
    return this.resource(scope, resource);
  }

  registerProducer(producer: SessionResourceProducer): void {
    if (this.registered) throw new AccessDeniedError();
    this.registered = true;
    const issuer: SessionResourceIssuer = {
      issue: (scope, facts) => this.issue(scope, facts),
      issueTransferStateRead: (scope, context, facts) =>
        this.issueTransferStateRead(scope, context, facts),
    };
    producer.bindIssuer(Object.freeze(issuer));
  }
  private issue(
    scope: TransactionScope,
    facts: SessionResourceFacts,
    mode: LockMode = 'exclusive',
  ): object {
    this.assertScope(scope, facts.subjectId, mode);
    if (facts.tenantId !== scope.tenantId) throw new AccessDeniedError();
    const snapshot = snapshotFacts(facts);
    const previous = this.latest.get(scope)?.get(facts.subjectId);
    // Re-reading unchanged owning facts must not invalidate same-scope permissions.
    if (
      previous &&
      JSON.stringify(this.resources.get(previous)?.facts) === JSON.stringify(snapshot)
    )
      return previous;
    const proof = Object.freeze({});
    this.resources.set(proof, Object.freeze({ scope, facts: snapshot }));
    let current = this.latest.get(scope);
    if (!current) {
      current = new Map();
      this.latest.set(scope, current);
    }
    current.set(facts.subjectId, proof);
    return proof;
  }
  private async issueTransferStateRead(
    scope: TransactionScope,
    context: unknown,
    facts: SessionResourceFacts,
  ): Promise<object> {
    // Keep the underlying resource key private even when the caller holds T30 exclusive.
    const resource = this.issue(scope, facts, 'shared');
    const plan = await this.reads.create(scope, context);
    const current = await this.reads.revalidate(scope, plan);
    if (!canAccess(current, this.resource(scope, resource, 'shared')))
      throw new SessionResourceUnavailableError();
    const proof = Object.freeze({});
    const revision = transferStateReadRevision(current);
    this.transferReads.set(proof, { scope, resource, plan, revision });
    return proof;
  }
  async transferTargets(
    scope: TransactionScope,
    readProof: unknown,
  ): Promise<readonly Readonly<{ id: string; name: string }>[]> {
    await this.checkTransferRead(scope, readProof);
    const groups = await this.groups.list(scope);
    await this.checkTransferRead(scope, readProof);
    return Object.freeze(groups.map((group) => Object.freeze({ id: group.id, name: group.name })));
  }
  async transferStateClaimGroups(
    scope: TransactionScope,
    readProof: unknown,
  ): Promise<readonly string[] | null> {
    const { plan, facts } = await this.checkTransferRead(scope, readProof);
    return !facts.isArchived && facts.activeSession?.ownerUserId === plan.actorUserId
      ? claimGroups(plan, facts)
      : null;
  }
  private async checkTransferRead(scope: TransactionScope, proof: unknown) {
    if (typeof proof !== 'object' || proof === null) throw new AccessDeniedError();
    const entry = this.transferReads.get(proof);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    this.resource(scope, entry.resource, 'shared');
    const plan = await this.reads.revalidate(scope, entry.plan);
    const facts = this.resource(scope, entry.resource, 'shared');
    if (transferStateReadRevision(plan) !== entry.revision || !canAccess(plan, facts))
      throw new SessionResourceUnavailableError();
    return { plan, facts };
  }
  async authorizeReplay(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: Readonly<{ expectedGeneration: number }>,
  ): Promise<object> {
    return this.issueReplay(scope, context, resource, {
      purpose: 'session_replay',
      expectedGeneration: request.expectedGeneration,
    });
  }
  async authorizeResumeReplay(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: ResumeReplayRequest,
  ): Promise<object> {
    return this.issueReplay(scope, context, resource, { ...request, purpose: 'resume_replay' });
  }
  private async issueReplay(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: ReplayRequest,
  ): Promise<object> {
    this.resource(scope, resource);
    if (typeof resource !== 'object' || resource === null) throw new AccessDeniedError();
    const entry = Object.freeze({
      scope,
      resource,
      request,
      plan: await this.reads.create(scope, context),
    });
    await this.checkReplay(entry);
    const permission = Object.freeze({});
    this.replays.set(permission, entry);
    return permission;
  }
  async revalidateReplay(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedSessionReplayPermission> {
    return this.revalidateReplayPermission(scope, permission, 'session_replay');
  }
  async revalidateResumeReplay(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedSessionReplayPermission<'resume_replay'>> {
    return this.revalidateReplayPermission(scope, permission, 'resume_replay');
  }
  private async revalidateReplayPermission<Purpose extends ReplayRequest['purpose']>(
    scope: TransactionScope,
    permission: unknown,
    purpose: Purpose,
  ): Promise<CheckedSessionReplayPermission<Purpose>> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.replays.get(permission);
    if (entry?.scope !== scope || entry.request.purpose !== purpose) throw new AccessDeniedError();
    return Object.freeze({ purpose, ...(await this.checkReplay(entry)) });
  }
  private async checkReplay(entry: ReplayEntry) {
    this.resource(entry.scope, entry.resource);
    const plan = await this.reads.revalidate(entry.scope, entry.plan);
    const facts = this.resource(entry.scope, entry.resource);
    if (!canAccess(plan, facts)) throw new SessionResourceUnavailableError();
    requireReplayVersion(entry.request, facts);
    return { actorUserId: plan.actorUserId, resource: facts };
  }
  async authorize(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: SessionResourceRequest,
  ): Promise<object> {
    this.resource(scope, resource);
    if (typeof resource !== 'object' || resource === null) throw new AccessDeniedError();
    const entry = Object.freeze({
      scope,
      resource,
      request: snapshotRequest(request),
      plan: await this.reads.create(scope, context),
    });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }
  async revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedSessionResourcePermission> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.permissions.get(permission);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }
  private async check(entry: PermissionEntry): Promise<CheckedSessionResourcePermission> {
    this.resource(entry.scope, entry.resource);
    const plan = await this.reads.revalidate(entry.scope, entry.plan);
    const facts = this.resource(entry.scope, entry.resource);
    if (!canAccess(plan, facts)) throw new SessionResourceUnavailableError();
    if (entry.request.action === 'transfer') {
      const target = await this.groups.find(entry.scope, entry.request.targetGroupId);
      if (target === null) throw new SessionResourceUnavailableError();
      await this.reads.revalidate(entry.scope, entry.plan);
      this.resource(entry.scope, entry.resource);
    }
    const allowedClaimGroupIds = claimGroups(plan, facts);
    if (entry.request.action === 'bind') {
      const target = entry.request.target;
      requireBinding(
        plan,
        facts,
        target.kind === 'existing' ? this.resource(entry.scope, target.resource) : null,
      );
    } else requireAction(entry.request, facts, plan, allowedClaimGroupIds);
    const checked = { actorUserId: plan.actorUserId, resource: facts, allowedClaimGroupIds };
    const action = entry.request.action;
    return action === 'channel_consent'
      ? Object.freeze({ ...checked, action, authorityStamp: consentAuthorityStamp(plan) })
      : Object.freeze({ ...checked, action });
  }
  private resource(
    scope: TransactionScope,
    proof: unknown,
    mode: LockMode = 'exclusive',
  ): SessionResourceFacts {
    if (typeof proof !== 'object' || proof === null) throw new AccessDeniedError();
    const entry = this.resources.get(proof);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    this.assertScope(scope, entry.facts.subjectId, mode);
    if (this.latest.get(scope)?.get(entry.facts.subjectId) !== proof) throw new AccessDeniedError();
    return entry.facts;
  }
  private assertScope(scope: TransactionScope, subjectId: string, mode: LockMode): void {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode,
    });
  }
}

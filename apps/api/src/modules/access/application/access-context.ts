import { AccessAuthentication } from './access-authentication.js';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { IdentityFacade, type MembershipState } from '#modules/identity';
import { WorkspaceFacade, type ActiveWorkspace } from '#modules/workspaces';
import {
  AccessDeniedError,
  AccessContextUnavailableError,
  type AccessContextRequest,
} from './access-policy.js';

interface ContextEntry {
  readonly scope: TransactionScope;
  readonly proof: unknown;
  readonly kind: AccessContextRequest['kind'];
}
export interface CurrentAccessAuthority {
  readonly actor: MembershipState;
  readonly workspace: ActiveWorkspace;
}
@Injectable()
export class AccessContextResolver {
  private readonly contexts = new WeakMap<object, ContextEntry>();
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly authentication: AccessAuthentication,
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspaceFacade,
  ) {}

  async create(scope: TransactionScope, request: AccessContextRequest): Promise<object> {
    if (!this.authentication.accepts(request.kind, request.proof))
      throw new AccessContextUnavailableError();
    const entry = Object.freeze({ scope, proof: request.proof, kind: request.kind });
    await this.load(entry, 'shared');
    const context = Object.freeze({});
    this.contexts.set(context, entry);
    return context;
  }

  async current(
    scope: TransactionScope,
    context: unknown,
    mode: LockMode,
  ): Promise<CurrentAccessAuthority> {
    const entry = this.entry(scope, context);
    if (entry.kind === 'original_session_background') throw new AccessDeniedError();
    return this.load(entry, mode);
  }

  async originalSessionSend(
    scope: TransactionScope,
    context: unknown,
  ): Promise<CurrentAccessAuthority> {
    const entry = this.entry(scope, context);
    if (entry.kind !== 'original_session_background') throw new AccessDeniedError();
    return this.load(entry, 'shared');
  }

  requireSubject(scope: TransactionScope, context: unknown, subjectId: string): Promise<void> {
    return this.authentication.requireSubject(scope, this.entry(scope, context).proof, subjectId);
  }
  async targets(
    scope: TransactionScope,
    context: unknown,
    userIds: readonly string[],
    mode: LockMode,
  ): Promise<readonly MembershipState[]> {
    const entry = this.entry(scope, context);
    if (entry.kind === 'original_session_background') throw new AccessDeniedError();
    await this.load(entry, mode);
    const targets = await this.identity.findMemberships(scope, { userIds: [...userIds] });
    await this.load(entry, mode);
    return targets;
  }

  private entry(scope: TransactionScope, context: unknown): ContextEntry {
    if (typeof context !== 'object' || context === null) throw new AccessDeniedError();
    const entry = this.contexts.get(context);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return entry;
  }

  private async load(entry: ContextEntry, mode: LockMode): Promise<CurrentAccessAuthority> {
    const binding = this.binding(entry, mode);
    await this.authentication.revalidate(entry.scope, entry.proof);
    const actor = await this.identity.findMembership(entry.scope, { userId: binding.actorId });
    const workspace = await this.workspaces.requireActive(entry.scope);
    await this.authentication.revalidate(entry.scope, entry.proof);
    this.binding(entry, mode);
    if (
      actor?.tenantId !== binding.tenantId ||
      actor.userId !== binding.actorId ||
      !actor.userEnabled ||
      !actor.membershipEnabled ||
      workspace.tenantId !== binding.tenantId
    )
      throw new AccessDeniedError();
    return Object.freeze({
      actor: Object.freeze({ ...actor }),
      workspace: Object.freeze({ ...workspace }),
    });
  }

  private binding(
    entry: ContextEntry,
    mode: LockMode,
  ): Readonly<{ tenantId: string; actorId: string }> {
    const routing = this.authentication.resolve(entry.proof);
    const binding = this.transactions.assertActive(entry.scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: entry.scope.tenantId,
      resourceId: entry.scope.tenantId,
      mode,
    });
    if (routing.tenantId !== binding.tenantId || routing.actorId !== binding.actorId)
      throw new AccessDeniedError();
    return binding;
  }
}

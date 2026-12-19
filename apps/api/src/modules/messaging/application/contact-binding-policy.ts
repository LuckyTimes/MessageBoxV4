import { Injectable } from '@nestjs/common';
import {
  AccessReadFacade,
  SessionResourceAuthorityFacade,
  permitsExistingBinding,
  type CheckedAccessReadPlan,
} from '#modules/access';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  DialogSessionRepository,
  type LoadedSessionResource,
} from './dialog-session.repository.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';

export interface AuthorizedBindingResource extends LoadedSessionResource {
  readonly kind: 'contact' | 'conversation';
}
@Injectable()
export class ContactBindingPolicy {
  constructor(
    private readonly reads: AccessReadFacade,
    private readonly authority: SessionResourceAuthorityFacade,
    private readonly sessions: DialogSessionRepository,
    private readonly transactions: TransactionRunner,
  ) {}
  async readPlan(
    scope: TransactionScope,
    context: unknown,
  ): Promise<Readonly<{ plan: object; facts: CheckedAccessReadPlan }>> {
    const plan = await this.reads.create(scope, context);
    return { plan, facts: await this.reads.revalidate(scope, plan) };
  }
  async identity(scope: TransactionScope, context: unknown): Promise<TrustedTenantBinding> {
    const { facts: checked } = await this.readPlan(scope, context);
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (binding.actorId !== checked.actorUserId || binding.tenantId !== checked.tenantId)
      throw new DatabaseUnavailableError();
    return binding;
  }
  async load(
    scope: TransactionScope,
    context: unknown,
    subjectId: string,
  ): Promise<AuthorizedBindingResource> {
    const loaded = await this.sessions.load(scope, subjectId);
    if (loaded === null) throw new SessionResourceUnavailableError();
    const permission = await this.authority.authorizeReplay(scope, context, loaded.proof, {
      expectedGeneration: loaded.subject.dialogGeneration,
    });
    const checked = await this.authority.revalidateReplay(scope, permission);
    return Object.freeze({ ...loaded, kind: checked.resource.kind });
  }
  async eligibleTargets(
    scope: TransactionScope,
    input: Readonly<{ plan: unknown; source: AuthorizedBindingResource; ids: readonly string[] }>,
  ): Promise<ReadonlyMap<string, AuthorizedBindingResource>> {
    const targets = await this.sessions.loadBindingTargets(scope, input.ids);
    const plan = await this.reads.revalidate(scope, input.plan);
    const origin = this.authority.currentSendResource(scope, input.source.proof);
    return new Map(
      targets
        .filter(({ proof }) =>
          permitsExistingBinding(plan, origin, this.authority.currentSendResource(scope, proof)),
        )
        .map((target) => [target.subject.id, { ...target, kind: 'contact' }]),
    );
  }
  async authorize(
    scope: TransactionScope,
    context: unknown,
    resources: Readonly<{ source: LoadedSessionResource; target: LoadedSessionResource | null }>,
  ): Promise<object> {
    const target = resources.target;
    const permission = await this.authority.authorize(scope, context, resources.source.proof, {
      action: 'bind',
      target: target === null ? { kind: 'new' } : { kind: 'existing', resource: target.proof },
    });
    await this.authority.revalidate(scope, permission);
    return permission;
  }
  async revalidate(scope: TransactionScope, permission: object): Promise<void> {
    await this.authority.revalidate(scope, permission);
  }
}

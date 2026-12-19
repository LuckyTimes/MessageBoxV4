import { Injectable } from '@nestjs/common';
import type { CheckedAccessReadPlan } from '#modules/access';
import { ConnectionFacade } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ContactBindingConflictError, transitionBinding } from '../domain/contact-binding.js';
import { ContactBindingPolicy, type AuthorizedBindingResource } from './contact-binding-policy.js';
import { ContactListRepository, type BindingCandidate } from './contact-list.repository.js';
import { DialogTransferRepository } from './dialog-transfer.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';

type BindingTarget = Readonly<{
  contactId: string;
  displayName: string;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
}>;

type Selection = Readonly<{
  source: AuthorizedBindingResource;
  accountId: string;
  plan: unknown;
  facts: CheckedAccessReadPlan;
}>;

function bindingResource(resource: AuthorizedBindingResource) {
  return { kind: resource.kind, state: resource.subject, active: resource.active };
}

@Injectable()
export class ContactBindingTargets {
  constructor(
    private readonly policy: ContactBindingPolicy,
    private readonly contacts: ContactListRepository,
    private readonly routes: DialogTransferRepository,
    private readonly connections: ConnectionFacade,
  ) {}

  async select(
    scope: TransactionScope,
    context: unknown,
    input: Readonly<{ subjectId: string; conversationId: string }>,
  ): Promise<Selection> {
    const source = await this.policy.load(scope, context, input.subjectId);
    if (source.subject.archivedAt !== null) throw new SessionResourceUnavailableError();
    await this.policy.authorize(scope, context, { source, target: null });
    const { plan, facts } = await this.policy.readPlan(scope, context);
    const { routes } = await this.routes.load(
      scope,
      input.subjectId,
      source.subject.assignmentVersion,
    );
    const route = routes.find(({ conversationId }) => conversationId === input.conversationId);
    if (!route || (!facts.isTenantAdmin && !facts.permittedAccountIds.includes(route.accountId)))
      throw new SessionResourceUnavailableError();
    return { source, accountId: route.accountId, plan, facts };
  }

  candidates(
    scope: TransactionScope,
    { source, plan }: Selection,
    input: Readonly<{ query: string; after?: string; limit: number }>,
  ): Promise<readonly BindingCandidate[]> {
    return this.contacts.bindingCandidates(scope, plan, {
      ...input,
      sourceId: source.subject.id,
      sourceGroupId: source.subject.currentGroupId,
    });
  }

  async requireAccount(scope: TransactionScope, accountId: string): Promise<void> {
    const account = await this.connections.findCurrent(scope, accountId);
    if (!account || !account.enabled || account.archived)
      throw new SessionResourceUnavailableError();
  }

  async project(
    scope: TransactionScope,
    context: unknown,
    { source, facts, plan }: Selection,
    candidates: readonly BindingCandidate[],
  ): Promise<BindingTarget[]> {
    const eligible = await this.policy.eligibleTargets(scope, {
      source,
      plan,
      ids: candidates.map(({ id }) => id),
    });
    const targets: BindingTarget[] = [];
    for (const candidate of candidates) {
      const target = eligible.get(candidate.id);
      if (!target) continue;
      try {
        transitionBinding(bindingResource(source), bindingResource(target), {
          expectedSource: source.subject,
          expectedTarget: target.subject,
          actorUserId: facts.actorUserId,
          now: new Date().toISOString(),
        });
        targets.push({
          contactId: candidate.id,
          displayName: candidate.displayName,
          subjectVersion: target.subject.version,
          assignmentVersion: target.subject.assignmentVersion,
          dialogGeneration: target.subject.dialogGeneration,
        });
      } catch (error) {
        if (!(error instanceof ContactBindingConflictError)) throw error;
      }
    }
    await this.policy.identity(scope, context);
    return targets;
  }
}

import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextResolver } from './access-context.js';
import { AccessDeniedError } from './access-policy.js';
import {
  SessionResourceAuthorityFacade,
  type SessionResourceFacts,
} from './session-resource-authority.js';
import { SendEligibilityFactsReader } from './send-eligibility-facts.js';
import {
  currentSendActor,
  currentlySendable,
  requireSameSendAuthority,
  captureAccountIds,
} from './send-eligibility-input.js';
import { permitsSelectedAccount, hasResponsibilityPermission } from '../domain/access-policy.js';

export interface OriginalSessionSendRequest {
  readonly accountId: string;
  readonly expectedSessionId: string;
  readonly expectedGeneration: number;
  readonly expectedAssignmentVersion: number;
}
export interface CheckedOriginalSessionSend {
  readonly purpose: 'original_session_background';
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly accountId: string;
  readonly resource: SessionResourceFacts;
  readonly accessRevision: number;
  readonly accessConfigVersion: number;
}
/** Current Access decision only. No enqueue/commit, payload binding, Media or dispatch authority. */
export abstract class OriginalSessionSendFacade {
  abstract authorize(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: OriginalSessionSendRequest,
  ): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedOriginalSessionSend>;
}
interface Entry {
  readonly scope: TransactionScope;
  readonly context: unknown;
  readonly resource: unknown;
  readonly request: OriginalSessionSendRequest;
}
@Injectable()
export class CurrentOriginalSessionSend extends OriginalSessionSendFacade {
  private readonly permissions = new WeakMap<object, Entry>();
  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly resources: SessionResourceAuthorityFacade,
    private readonly facts: SendEligibilityFactsReader,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }

  async authorize(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: OriginalSessionSendRequest,
  ): Promise<object> {
    const accountId = captureAccountIds([request.accountId])[0];
    if (!accountId) throw new AccessDeniedError();
    const entry = Object.freeze({
      scope,
      context,
      resource,
      request: Object.freeze({ ...request, accountId }),
    });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }
  async revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedOriginalSessionSend> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.permissions.get(permission);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }
  private current(entry: Entry): SessionResourceFacts {
    const { scope, request } = entry;
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: request.accountId,
      mode: 'shared',
    });
    const resource = this.resources.currentSendResource(scope, entry.resource);
    if (
      resource.isArchived ||
      resource.activeSession?.id !== request.expectedSessionId ||
      resource.dialogGeneration !== request.expectedGeneration ||
      resource.assignmentVersion !== request.expectedAssignmentVersion ||
      !resource.conversationAccountIds.includes(request.accountId)
    )
      throw new AccessDeniedError();
    return resource;
  }
  private async check(entry: Entry): Promise<CheckedOriginalSessionSend> {
    const before = await this.contexts.originalSessionSend(entry.scope, entry.context);
    const initial = this.current(entry);
    await this.contexts.requireSubject(entry.scope, entry.context, initial.subjectId);
    const projection = await this.facts.load(
      entry.scope,
      before.actor.userId,
      initial.conversationAccountIds,
    );
    const after = await this.contexts.originalSessionSend(entry.scope, entry.context);
    requireSameSendAuthority(before, after);
    const resource = this.current(entry);
    const actor = currentSendActor(after, projection.facts);
    const groupIds = projection.facts.accountGroups
      .filter((account) => resource.conversationAccountIds.includes(account.accountId))
      .flatMap((account) => account.groupIds);
    const subject = { ...resource, conversationAccountGroupIds: groupIds };
    // An existing owning association permits the original-account transfer reply
    // exception; selected-empty, current ACL and exact responsibility still apply.
    const responsibility =
      resource.activeSession === null
        ? null
        : {
            tenantId: resource.tenantId,
            subjectId: resource.subjectId,
            ownerId: resource.activeSession.ownerUserId,
            isActive: true,
          };
    if (
      !currentlySendable(
        projection.flags.find((account) => account.accountId === entry.request.accountId),
      ) ||
      !hasResponsibilityPermission(actor, subject, 'send', responsibility) ||
      !permitsSelectedAccount(actor, entry.request.accountId)
    )
      throw new AccessDeniedError();
    return Object.freeze({
      purpose: 'original_session_background',
      tenantId: entry.scope.tenantId,
      actorUserId: actor.userId,
      accountId: entry.request.accountId,
      resource,
      accessRevision: projection.facts.accessRevision,
      accessConfigVersion: projection.facts.configVersion,
    });
  }
}

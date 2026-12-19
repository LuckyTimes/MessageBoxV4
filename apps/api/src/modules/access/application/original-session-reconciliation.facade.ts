import { Injectable } from '@nestjs/common';
import { DeliverySessionOrigin } from './delivery-session-origin.js';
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
} from './send-eligibility-input.js';
import { canReadHistoricalFact, permitsSelectedAccount } from '../domain/access-policy.js';

export interface OriginalSessionReconciliationFacts {
  readonly tenantId: string;
  readonly actorId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly sessionId: string;
  readonly groupId: string;
  readonly dialogGeneration: number;
  readonly reference: string;
  readonly leaseExpiresAt: string;
}

export interface OriginalSessionReconciliationIssuer {
  issue(scope: TransactionScope, facts: OriginalSessionReconciliationFacts): object;
}

export abstract class OriginalSessionReconciliationRegistration {
  abstract registerProducer(producer: {
    bindIssuer(issuer: OriginalSessionReconciliationIssuer): void;
  }): void;
}

/** Current authority for a registered archived attempt in this transaction. */
export abstract class OriginalSessionReconciliationFacade {
  abstract authorize(scope: TransactionScope, resource: unknown, attempt: unknown): Promise<object>;
  abstract revalidate(scope: TransactionScope, permission: unknown): Promise<void>;
}

interface ReconciliationPermission {
  readonly scope: TransactionScope;
  readonly resource: unknown;
  readonly attempt: OriginalSessionReconciliationFacts;
  readonly context: object;
}

@Injectable()
export class CurrentOriginalSessionReconciliation
  extends OriginalSessionReconciliationFacade
  implements OriginalSessionReconciliationRegistration
{
  private registered = false;
  private readonly attempts = new WeakMap<
    object,
    Readonly<{ scope: TransactionScope; facts: OriginalSessionReconciliationFacts }>
  >();
  private readonly permissions = new WeakMap<object, ReconciliationPermission>();

  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly resources: SessionResourceAuthorityFacade,
    private readonly facts: SendEligibilityFactsReader,
    private readonly origins: DeliverySessionOrigin,
  ) {
    super();
  }

  registerProducer(producer: {
    bindIssuer(issuer: OriginalSessionReconciliationIssuer): void;
  }): void {
    if (this.registered) throw new AccessDeniedError();
    this.registered = true;
    producer.bindIssuer(
      Object.freeze({
        issue: (scope: TransactionScope, facts: OriginalSessionReconciliationFacts): object => {
          const proof = Object.freeze({});
          this.attempts.set(proof, Object.freeze({ scope, facts: Object.freeze({ ...facts }) }));
          return proof;
        },
      }),
    );
  }

  async authorize(scope: TransactionScope, resource: unknown, attempt: unknown): Promise<object> {
    if (typeof attempt !== 'object' || attempt === null) throw new AccessDeniedError();
    const entry = this.attempts.get(attempt);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    this.current(scope, resource, entry.facts);
    const reference: unknown = JSON.parse(entry.facts.reference);
    const context = await this.contexts.create(scope, {
      kind: 'original_session_background',
      proof: this.origins.recover(reference),
    });
    const checked = Object.freeze({ scope, resource, attempt: entry.facts, context });
    await this.check(checked);
    const permission = Object.freeze({});
    this.permissions.set(permission, checked);
    return permission;
  }

  async revalidate(scope: TransactionScope, permission: unknown): Promise<void> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.permissions.get(permission);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    await this.check(entry);
  }

  private current(
    scope: TransactionScope,
    proof: unknown,
    attempt: OriginalSessionReconciliationFacts,
  ): SessionResourceFacts {
    const resource = this.resources.currentSendResource(scope, proof);
    if (
      resource.tenantId !== attempt.tenantId ||
      resource.subjectId !== attempt.subjectId ||
      !resource.isArchived ||
      resource.activeSession !== null ||
      resource.dialogGeneration - attempt.dialogGeneration !== 1 ||
      !resource.conversationAccountIds.includes(attempt.accountId) ||
      !(Date.parse(attempt.leaseExpiresAt) > Date.now())
    )
      throw new AccessDeniedError();
    return resource;
  }

  private async check(entry: ReconciliationPermission): Promise<void> {
    const { scope, resource, attempt, context } = entry;
    const before = await this.contexts.originalSessionSend(scope, context);
    if (before.actor.userId !== attempt.actorId || before.actor.tenantId !== attempt.tenantId)
      throw new AccessDeniedError();
    const initial = this.current(scope, resource, attempt);
    await this.contexts.requireSubject(scope, context, initial.subjectId);
    const projection = await this.facts.load(
      scope,
      attempt.actorId,
      initial.conversationAccountIds,
    );
    const after = await this.contexts.originalSessionSend(scope, context);
    requireSameSendAuthority(before, after);
    const current = this.current(scope, resource, attempt);
    const actor = currentSendActor(after, projection.facts);
    const groupIds = projection.facts.accountGroups
      .filter((account) => current.conversationAccountIds.includes(account.accountId))
      .flatMap((account) => account.groupIds);
    if (
      !canReadHistoricalFact(
        actor,
        { ...current, conversationAccountGroupIds: groupIds },
        {
          tenantId: attempt.tenantId,
          subjectId: attempt.subjectId,
          responsibility: { sessionId: attempt.sessionId, groupId: attempt.groupId },
          historyGroupId: null,
        },
      ) ||
      !permitsSelectedAccount(actor, attempt.accountId) ||
      !currentlySendable(
        projection.flags.find((account) => account.accountId === attempt.accountId),
      )
    )
      throw new AccessDeniedError();
  }
}

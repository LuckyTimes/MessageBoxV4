import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  canUseBaseSendAccount,
  permitsSelectedAccount,
  canUseSendAccount,
  hasResponsibilityPermission,
} from '../domain/access-policy.js';
import { AccessContextResolver } from './access-context.js';
import {
  SendEligibilityFacade,
  type SendAccountFactsRequest,
  type SendEligibilitySnapshot,
  type ReplyPolicyRequest,
  type ReplyPolicyDecision,
} from './send-eligibility.facade.js';
import { SendEligibilityFactsReader } from './send-eligibility-facts.js';
import {
  captureAccountIds,
  captureReply,
  currentSendActor,
  currentlySendable,
  requireSameSendAuthority,
} from './send-eligibility-input.js';
import { AccessContextUnavailableError } from './access-policy.js';
@Injectable()
export class CurrentSendEligibilityFacade extends SendEligibilityFacade {
  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly facts: SendEligibilityFactsReader,
  ) {
    super();
  }
  async candidates(
    scope: TransactionScope,
    context: unknown,
    input: SendAccountFactsRequest,
  ): Promise<SendEligibilitySnapshot> {
    const ids = captureAccountIds(input.accountIds);
    const before = await this.contexts.current(scope, context, 'shared');
    const projection = await this.facts.load(scope, before.actor.userId, ids);
    const after = await this.contexts.current(scope, context, 'shared');
    requireSameSendAuthority(before, after);
    const actor = currentSendActor(after, projection.facts);
    const groups = new Map(
      projection.facts.accountGroups.map((account) => [account.accountId, account]),
    );
    const flags = new Map(projection.flags.map((account) => [account.accountId, account]));
    const accountIds = ids.filter((accountId) => {
      const account = groups.get(accountId);
      if (!account) throw new AccessContextUnavailableError();
      return (
        currentlySendable(flags.get(accountId)) &&
        canUseBaseSendAccount(actor, {
          tenantId: scope.tenantId,
          accountId,
          groupIds: account.groupIds,
        }) &&
        permitsSelectedAccount(actor, accountId)
      );
    });
    return Object.freeze({
      accountIds: Object.freeze(accountIds),
      accessRevision: projection.facts.accessRevision,
      accessConfigVersion: projection.facts.configVersion,
    });
  }
  async replyPolicy(
    scope: TransactionScope,
    context: unknown,
    input: ReplyPolicyRequest,
  ): Promise<ReplyPolicyDecision> {
    const snapshot = captureReply(input);
    const before = await this.contexts.current(scope, context, 'shared');
    const projection = await this.facts.load(scope, before.actor.userId, [
      snapshot.linkedAccount.accountId,
    ]);
    const after = await this.contexts.current(scope, context, 'shared');
    requireSameSendAuthority(before, after);
    const actor = currentSendActor(after, projection.facts);
    const groups = projection.facts.accountGroups[0];
    if (groups?.accountId !== snapshot.linkedAccount.accountId)
      throw new AccessContextUnavailableError();
    const account = Object.freeze({ ...snapshot.linkedAccount, groupIds: groups.groupIds });
    const eligible =
      currentlySendable(projection.flags[0]) &&
      hasResponsibilityPermission(
        actor,
        snapshot.subjectFacts,
        'send',
        snapshot.activeResponsibility,
      ) &&
      canUseSendAccount(actor, snapshot.subjectFacts, account, snapshot.originalReplyFacts);
    return Object.freeze({
      eligible,
      accessRevision: projection.facts.accessRevision,
      accessConfigVersion: projection.facts.configVersion,
    });
  }
}

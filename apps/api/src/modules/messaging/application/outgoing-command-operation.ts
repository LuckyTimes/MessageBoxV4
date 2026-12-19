import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { DialogCommandConflictError } from '../domain/dialog-command.js';
import type { OutgoingCommandResult } from '../domain/outgoing-command.js';
import {
  OutgoingCommandRepository,
  type CurrentOutgoingOutcome,
} from './outgoing-command.repository.js';
import {
  OutgoingCommandPolicy,
  OutgoingAccountPolicy,
  type OutgoingAccess,
} from './outgoing-command-policy.js';
import { OutgoingCommandPayload } from './outgoing-command-payload.js';
import {
  OutgoingAttachmentPlanChangedError,
  type AuthenticatedOutgoingExecution,
} from './outgoing-command-planning.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';

@Injectable()
export class OutgoingCommandOperation {
  constructor(
    private readonly policy: OutgoingCommandPolicy,
    private readonly accounts: OutgoingAccountPolicy,
    private readonly repository: OutgoingCommandRepository,
    private readonly payload: OutgoingCommandPayload,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    staged: AuthenticatedOutgoingExecution,
  ): Promise<CurrentOutgoingOutcome> {
    const bound = await this.policy.open(scope, proof);
    if (
      bound.actorId !== staged.identity.actorUserId ||
      bound.tenantId !== staged.identity.tenantId
    )
      throw new SessionResourceUnavailableError();
    const scoped = staged.originalSessionReference.purpose === 'original_dialog_session';
    if (scoped) await this.policy.requireNew(scope, bound, staged.command);
    else await this.policy.current(scope, bound, staged.command.subjectId);
    await this.requireRoute(scope, staged);
    const stored = await this.policy.find(scope, staged.identity);
    const exactReplay =
      stored?.operation === 'send' &&
      stored.requestHash === staged.requestHash &&
      stored.subjectId === staged.command.subjectId &&
      stored.result.kind === 'outgoing';
    await this.accounts.current(scope, staged.command.accountId, exactReplay);
    if (stored !== null) {
      if (!exactReplay) throw new DialogCommandConflictError();
      await this.requireAttachmentPlan(scope, staged, stored.result.messageId);
      const result = await this.outcome(scope, bound, staged, stored.result);
      await this.replayPayload(scope, proof, { bound, staged, origin: stored.result });
      return result;
    }
    await this.requireAttachmentPlan(scope, staged, staged.result.messageId);
    await this.accept(scope, proof, bound, staged);
    return this.outcome(scope, bound, staged, staged.result);
  }
  private async requireAttachmentPlan(
    scope: TransactionScope,
    staged: AuthenticatedOutgoingExecution,
    messageId: string,
  ): Promise<void> {
    if (staged.command.attachmentIds.length === 0) return;
    const plan = staged.attachmentPlan;
    const accounts = await this.repository.attachmentAccounts(scope, staged.command);
    if (
      plan?.messageId !== messageId ||
      JSON.stringify(plan.accountIds) !== JSON.stringify(accounts)
    )
      throw new OutgoingAttachmentPlanChangedError();
  }
  private async requireRoute(
    scope: TransactionScope,
    staged: AuthenticatedOutgoingExecution,
  ): Promise<void> {
    const route = await this.repository.route(scope, staged.command);
    if (route === null) throw new SessionResourceUnavailableError();
  }
  private async accept(
    scope: TransactionScope,
    proof: unknown,
    bound: OutgoingAccess,
    staged: AuthenticatedOutgoingExecution,
  ): Promise<void> {
    const command = staged.command;
    const checked = await this.accounts.requireNew(scope, bound, command);
    const observesAttachment = staged.operationObservation !== undefined;
    // The attachment observation is consumed against the current route in this scope.
    if (observesAttachment) await this.requireRoute(scope, staged);
    const token = await this.payload.prepare(
      scope,
      {
        tenantId: bound.tenantId,
        actorId: bound.actorId,
        subjectId: command.subjectId,
        accountId: command.accountId,
        conversationId: command.conversationId,
        dialogGeneration: command.dialogGeneration,
        accountGeneration: checked.account.accountGeneration,
        provider: checked.account.provider,
      },
      command,
      attachmentAuthority(proof, staged, null),
    );
    if (!observesAttachment) {
      await this.accounts.requireNew(scope, bound, command);
      // Channel consent replaces the repository's resource proof; issue a fresh one last.
      await this.requireRoute(scope, staged);
      await this.payload.revalidate(scope, token);
    }
    const current = await this.policy.requireNew(scope, bound, command);
    if (current.active === null) throw new DatabaseUnavailableError();
    await this.repository.insert(scope, {
      ...staged,
      context: {
        actorDisplayName: null,
        sessionId: current.active.id,
        groupId: current.active.groupId,
        subjectVersion: current.subject.version,
        assignmentVersion: current.subject.assignmentVersion,
        dialogGeneration: current.subject.dialogGeneration,
        accountGeneration: checked.account.accountGeneration,
        accountConfigVersion: checked.account.accountConfigVersion,
        consentId: checked.consent?.consentId ?? null,
        consentVersion: checked.consent?.consentVersion ?? null,
        consentAuthorityStamp: checked.consent?.authorityStamp ?? null,
      },
    });
    await this.finalizeAttachments(scope, staged, token);
  }
  private async finalizeAttachments(
    scope: TransactionScope,
    staged: AuthenticatedOutgoingExecution,
    token: object,
  ): Promise<void> {
    if (staged.command.attachmentIds.length === 0) return;
    const ids = await this.payload.bind(scope, token, staged.result.messageId);
    await this.repository.requireAttachmentBindings(scope, {
      command: staged.command,
      messageId: staged.result.messageId,
      attachmentIds: ids,
    });
  }
  private async replayPayload(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      bound: OutgoingAccess;
      staged: AuthenticatedOutgoingExecution;
      origin: OutgoingCommandResult;
    }>,
  ): Promise<void> {
    const { bound, staged, origin } = input;
    const scoped = staged.originalSessionReference.purpose === 'original_dialog_session';
    if (staged.command.attachmentIds.length === 0) {
      if (scoped) await this.accounts.requireNew(scope, bound, staged.command);
      return;
    }
    const account = scoped
      ? (await this.accounts.requireNew(scope, bound, staged.command)).account
      : await this.accounts.current(scope, staged.command.accountId);
    const token = await this.payload.prepare(
      scope,
      {
        tenantId: bound.tenantId,
        actorId: bound.actorId,
        subjectId: staged.command.subjectId,
        accountId: staged.command.accountId,
        conversationId: staged.command.conversationId,
        dialogGeneration: staged.command.dialogGeneration,
        accountGeneration: account.accountGeneration,
        provider: account.provider,
      },
      staged.command,
      {
        proof,
        messageId: origin.messageId,
        credentialBindingHash: staged.credentialBindingHash,
        operationObservation: staged.operationObservation,
      },
    );
    await this.repository.requireAttachmentBindings(scope, {
      command: staged.command,
      messageId: origin.messageId,
      attachmentIds: this.payload.bindings(scope, token),
    });
  }
  private async outcome(
    scope: TransactionScope,
    bound: OutgoingAccess,
    staged: AuthenticatedOutgoingExecution,
    origin: OutgoingCommandResult,
  ): Promise<CurrentOutgoingOutcome> {
    await this.policy.current(scope, bound, staged.command.subjectId);
    await this.requireRoute(scope, staged);
    const account = await this.accounts.current(scope, staged.command.accountId);
    const result = await this.repository.outcome(scope, bound.readPlan, {
      origin,
      presentedOrigin: staged.originalSessionReference,
      accountId: staged.command.accountId,
      conversationId: staged.command.conversationId,
      effectiveCutoff: account.effectiveCutoff,
    });
    if (result === null) throw new SessionResourceUnavailableError();
    return result;
  }
}

function attachmentAuthority(
  proof: unknown,
  staged: AuthenticatedOutgoingExecution,
  messageId: string | null,
) {
  return {
    proof,
    messageId,
    credentialBindingHash: staged.credentialBindingHash,
    operationObservation: staged.operationObservation,
  };
}

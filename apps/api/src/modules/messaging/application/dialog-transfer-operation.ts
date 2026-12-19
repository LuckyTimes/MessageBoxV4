import type { DialogActionPrincipal } from './private-delivery-credentials.js';
import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DialogSessionRepository } from './dialog-session.repository.js';
import {
  DialogTransferRepository,
  type TransferCommand,
  type TransferResponse,
} from './dialog-transfer.js';
import { ChannelConsentPolicy } from './channel-consent-policy.js';
import { SessionStateReader } from './session-state.facade.js';
import { transitionTransfer } from '../domain/dialog-transfer.js';
import {
  matchDialogCommand,
  type DialogCommandOutcome,
  type DialogCommandIdentity,
  type TransferCommandResult,
} from '../domain/dialog-command.js';
import type { SessionSubjectSnapshot } from '../domain/dialog-sessions.js';

export interface StagedTransferCommand extends TransferCommand {
  readonly requestHash: string;
  readonly intentId: string;
}
function transferResult(
  before: SessionSubjectSnapshot,
  after: SessionSubjectSnapshot,
): TransferCommandResult {
  return {
    kind: 'transfer',
    subjectId: after.id,
    subjectVersion: after.version,
    assignmentVersion: after.assignmentVersion,
    currentGroupId: after.currentGroupId,
    fromGroupId: before.currentGroupId,
  };
}
function transferOutcome(
  identity: DialogCommandIdentity,
  command: StagedTransferCommand,
  subject: SessionSubjectSnapshot,
): DialogCommandOutcome {
  const result = transferResult(subject, subject);
  return {
    ...identity,
    operation: 'transfer:' + subject.id,
    requestHash: command.requestHash,
    subjectId: subject.id,
    resultId: subject.id,
    result,
  };
}
@Injectable()
export class DialogTransferOperation {
  constructor(
    private readonly policy: ChannelConsentPolicy,
    private readonly sessions: DialogSessionRepository,
    private readonly transfers: DialogTransferRepository,
    private readonly states: SessionStateReader,
  ) {}
  async execute(
    scope: TransactionScope,
    principal: DialogActionPrincipal,
    command: StagedTransferCommand,
  ): Promise<TransferResponse> {
    const context = await this.policy.context(scope, principal.proof, principal.kind);
    return this.executeInContext(scope, context, command);
  }
  async executeInContext(
    scope: TransactionScope,
    context: object,
    command: StagedTransferCommand,
  ): Promise<TransferResponse> {
    const bound = await this.policy.load(scope, context, command);
    const identity = {
      tenantId: scope.tenantId,
      actorUserId: bound.actorId,
      clientKey: command.idempotencyKey,
    };
    const wanted = transferOutcome(identity, command, bound.loaded.subject);
    const existing = await this.sessions.find(scope, identity);
    if (existing !== null) {
      matchDialogCommand(existing, wanted);
      return this.response(scope, context, command.subjectId, existing.result.subjectVersion);
    }
    const permission = await this.policy.authorize(scope, bound, {
      action: 'transfer',
      targetGroupId: command.targetGroupId,
    });
    const transition = transitionTransfer(bound.loaded.subject, bound.loaded.active, {
      ...command,
      actorUserId: bound.actorId,
      now: new Date().toISOString(),
    });
    await this.policy.revalidate(scope, permission);
    if (transition.changed) {
      await this.transfers.stage(scope, transition);
      await this.policy.revalidate(scope, permission);
      await this.sessions.apply(scope, {
        before: bound.loaded.subject,
        transition,
        intentId: command.intentId,
        reason: 'transfer',
      });
    }
    const result = transferResult(bound.loaded.subject, transition.subject);
    await this.sessions.insert(scope, { ...wanted, result });
    return this.response(scope, context, command.subjectId, transition.subject.version);
  }
  private async response(
    scope: TransactionScope,
    context: object,
    subjectId: string,
    version: number,
  ): Promise<TransferResponse> {
    const current = await this.states.findInContext(scope, context, subjectId);
    if (current === null) return Object.freeze({ status: 'access_revoked' });
    return Object.freeze({
      status: 'transferred',
      outcome: Object.freeze({ subjectId, version }),
      current,
    });
  }
}

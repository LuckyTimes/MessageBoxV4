import { Injectable } from '@nestjs/common';
import {
  DeliveryRecoveryRepository,
  type CurrentDelivery,
  type DeliveryLocation,
  type DeliverySelection,
} from './delivery-recovery.repository.js';
import { DeliveryRecoveryPolicy, currentDeliveryCommand } from './delivery-recovery-policy.js';
import { DialogSessionRepository } from './dialog-session.repository.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';
import { DialogCommandConflictError } from '../domain/dialog-command.js';
import {
  DeliveryRecoveryConflictError,
  type DeliveryRetryCommand,
  type DeliveryRetryResult,
} from '../domain/delivery-recovery.js';
import type { DeliveryScopeContext } from './delivery-recovery-scope.js';
import { retryFingerprint, retryIdentifiers } from './delivery-recovery-planning.js';

export interface AuthorizedDelivery {
  readonly current: CurrentDelivery;
  readonly selection: DeliverySelection;
  readonly readPlan: object;
  readonly authorization: object;
}
export interface DeliveryRetryView {
  readonly current: CurrentDelivery;
  readonly outcome: DeliveryRetryResult;
}
@Injectable()
export class DeliveryRecoveryOperation {
  constructor(
    private readonly repository: DeliveryRecoveryRepository,
    private readonly policy: DeliveryRecoveryPolicy,
    private readonly commands: DialogSessionRepository,
  ) {}
  async locate(context: DeliveryScopeContext, messageId: string): Promise<DeliveryLocation> {
    const location = await this.repository.locate(context.scope, messageId);
    if (!location) throw new SessionResourceUnavailableError();
    return location;
  }
  async read(
    context: DeliveryScopeContext,
    location: DeliveryLocation,
    command: DeliveryRetryCommand | null,
  ): Promise<AuthorizedDelivery> {
    const access = await this.policy.readContext(context.scope, context.proof, location);
    const current = await this.repository.read(
      context.scope,
      access.access.readPlan,
      access.selection,
    );
    if (!current) throw new SessionResourceUnavailableError();
    await this.policy.requireIntegrationOrigin(
      context.scope,
      context.proof,
      current.origin.originalSessionReference,
    );
    if (command) await this.requireOriginalMutation(context, current);
    const selected = command ?? currentDeliveryCommand(current, access.resource);
    const authorization = await this.policy.authorize(
      context.scope,
      context.proof,
      current,
      selected,
    );
    return {
      current,
      authorization,
      selection: access.selection,
      readPlan: access.access.readPlan,
    };
  }
  requireOriginalMutation(context: DeliveryScopeContext, current: CurrentDelivery): Promise<void> {
    return this.policy.requireOriginalMutation(context.scope, context.proof, current.origin);
  }
  async replay(
    context: DeliveryScopeContext,
    command: DeliveryRetryCommand,
    current: CurrentDelivery,
  ): Promise<DeliveryRetryView | null> {
    const stored = await this.commands.find(context.scope, {
      tenantId: context.binding.tenantId,
      actorUserId: context.binding.actorId,
      clientKey: command.idempotencyKey,
    });
    if (!stored) return null;
    if (
      stored.operation !== 'retry' ||
      stored.requestHash !== retryFingerprint(context.binding, command) ||
      stored.subjectId !== command.subjectId ||
      stored.result.kind !== 'delivery_retry' ||
      stored.result.messageId !== command.messageId
    )
      throw new DialogCommandConflictError();
    return { current, outcome: stored.result };
  }
  async retry(
    context: DeliveryScopeContext,
    command: DeliveryRetryCommand,
    authorized: AuthorizedDelivery,
    evidenceReceipt: unknown,
  ): Promise<DeliveryRetryView> {
    const current = authorized.current;
    const attempt = current.attempts.find((entry) => entry.id === command.expectedAttemptId);
    if (!attempt || !current.projection.retryable) throw new DeliveryRecoveryConflictError();
    const ids = retryIdentifiers();
    const outcome: DeliveryRetryResult = {
      kind: 'delivery_retry',
      subjectId: command.subjectId,
      subjectVersion: command.expectedVersion,
      intentId: ids.intentId,
      messageId: command.messageId,
      initialAttemptId: current.initialAttemptId,
      retryAttemptId: ids.retryAttemptId,
    };
    await this.repository.retry(context.scope, authorized.readPlan, {
      identity: {
        tenantId: context.binding.tenantId,
        actorUserId: context.binding.actorId,
        clientKey: command.idempotencyKey,
      },
      command,
      result: outcome,
      requestHash: retryFingerprint(context.binding, command),
      providerKey: ids.providerKey,
      expectedRevision: attempt.revision,
      changeIntentId: ids.changeIntentId,
      selection: authorized.selection,
      authorization: authorized.authorization,
      evidenceReceipt,
    });
    const updated = await this.read(context, command, command);
    return { current: updated.current, outcome };
  }
}

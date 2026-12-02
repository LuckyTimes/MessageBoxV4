import { Injectable } from '@nestjs/common';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DeliveryRetryCommand } from '../domain/delivery-recovery.js';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import type { OutgoingCommand } from '../domain/outgoing-command.js';
import {
  DeliveryRetryAuthorization,
  type AcceptedDeliveryRetry,
  type CurrentDelivery,
  type DeliveryLocation,
  type DeliverySelection,
} from './delivery-recovery.repository.js';
import {
  OutgoingCommandPolicy,
  OutgoingAccountPolicy,
  type OutgoingAccess,
} from './outgoing-command-policy.js';
import type { LoadedSessionResource } from './dialog-session.repository.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';

export interface DeliveryReadContext {
  readonly access: OutgoingAccess;
  readonly selection: DeliverySelection;
  readonly resource: LoadedSessionResource;
}
interface RetryGrant {
  readonly scope: TransactionScope;
  readonly proof: unknown;
  readonly command: DeliveryRetryCommand;
  readonly origin: CurrentDelivery['origin'];
}
function policyCommand(command: DeliveryRetryCommand): OutgoingCommand {
  // These values adapt only the existing permission selector; no send payload is created or stored.
  return { ...command, text: '', attachmentIds: [] };
}
export function currentDeliveryCommand(
  current: CurrentDelivery,
  resource: LoadedSessionResource,
): DeliveryRetryCommand {
  const origin = current.origin;
  return {
    messageId: origin.messageId,
    subjectId: origin.subjectId,
    accountId: origin.accountId,
    conversationId: origin.conversationId,
    sessionId: origin.sessionId,
    expectedVersion: resource.subject.version,
    expectedAssignmentVersion: resource.subject.assignmentVersion,
    dialogGeneration: resource.subject.dialogGeneration,
    expectedAttemptId: origin.currentAttemptId,
    idempotencyKey: 'delivery-status-read',
    consent:
      origin.consentId === null || origin.consentVersion === null
        ? null
        : { id: origin.consentId, version: origin.consentVersion },
  };
}
@Injectable()
export class DeliveryRecoveryPolicy extends DeliveryRetryAuthorization {
  private readonly grants = new WeakMap<object, RetryGrant>();
  constructor(
    private readonly policy: OutgoingCommandPolicy,
    private readonly accounts: OutgoingAccountPolicy,
    private readonly reads: AccessReadFacade,
  ) {
    super();
  }
  checkedRead(scope: TransactionScope, plan: unknown): Promise<CheckedAccessReadPlan> {
    return this.reads.revalidate(scope, plan);
  }
  async readContext(
    scope: TransactionScope,
    proof: unknown,
    location: DeliveryLocation,
  ): Promise<DeliveryReadContext> {
    const access = await this.policy.open(scope, proof);
    const resource = await this.policy.current(scope, access, location.subjectId);
    const account = await this.accounts.current(scope, location.accountId);
    return {
      access,
      resource,
      selection: {
        ...location,
        effectiveCutoff: account.effectiveCutoff,
        dialogGeneration: resource.subject.dialogGeneration,
      },
    };
  }
  async authorize(
    scope: TransactionScope,
    proof: unknown,
    current: CurrentDelivery,
    command: DeliveryRetryCommand,
  ): Promise<object> {
    const grant = { scope, proof, command, origin: current.origin };
    await this.requireCurrent(grant);
    const handle = Object.freeze({});
    this.grants.set(handle, grant);
    return handle;
  }
  async authorizeRetry(scope: TransactionScope, input: AcceptedDeliveryRetry): Promise<void> {
    const handle = input.authorization;
    if (typeof handle !== 'object' || handle === null) throw new DeliveryEvidenceUnavailableError();
    const grant = this.grants.get(handle);
    this.grants.delete(handle);
    if (grant?.scope !== scope || JSON.stringify(grant.command) !== JSON.stringify(input.command))
      throw new DeliveryEvidenceUnavailableError();
    await this.requireCurrent(grant);
  }
  private async requireCurrent(grant: RetryGrant): Promise<void> {
    const { scope, proof, command, origin } = grant;
    const bound = await this.policy.open(scope, proof);
    if (bound.actorId !== origin.actorUserId || bound.tenantId !== origin.tenantId)
      throw new SessionResourceUnavailableError();
    if (
      command.sessionId !== origin.sessionId ||
      command.dialogGeneration !== origin.dialogGeneration
    )
      throw new SessionResourceUnavailableError();
    const selected = policyCommand(command);
    await this.policy.requireNew(scope, bound, selected);
    const checked = await this.accounts.requireNew(scope, bound, selected);
    if (checked.account.accountGeneration !== origin.accountGeneration)
      throw new SessionResourceUnavailableError();
    // Consent reloads resource authority: the final proof must be freshly minted after it.
    await this.policy.requireNew(scope, bound, selected);
  }
}

import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DomainError } from '#shared/domain/domain-error';
import type {
  PrivateDeliveryHeaders,
  PrivateDeliveryMutationHeaders,
} from './private-delivery-credentials.js';
import type { LockPlan, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { DeliveryAttemptSnapshot } from '#modules/connections';
import {
  captureDeliveryRetry,
  DeliveryRecoveryConflictError,
  type DeliveryRetryCommand,
} from '../domain/delivery-recovery.js';
import {
  DeliveryMutationScope,
  DeliveryReadScope,
  type DeliveryScopeContext,
} from './delivery-recovery-scope.js';
import {
  DeliveryRecoveryOperation,
  type DeliveryRetryView,
} from './delivery-recovery-operation.js';
import { deliveryTenantLocks, deliveryMessageLocks } from './delivery-recovery-planning.js';
import {
  DeliveryRecoveryRepository,
  type CurrentDelivery,
} from './delivery-recovery.repository.js';
import { OutgoingAccountPolicy, OutgoingCommandPolicy } from './outgoing-command-policy.js';
import type { CurrentOutgoingOutcome } from './outgoing-command.repository.js';
import type { LoadedSessionResource } from './dialog-session.repository.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';
import { deliveryAttemptSnapshot } from './delivery-attempt-owner.js';
import { DeliveryRecoveryLookup } from './delivery-recovery-lookup.js';
import { DeliveryEvidenceOperation } from './delivery-evidence-operation.js';

@Injectable()
export class DeliveryStatusUseCase {
  constructor(
    private readonly scopes: DeliveryReadScope,
    private readonly operation: DeliveryRecoveryOperation,
  ) {}
  async execute(headers: PrivateDeliveryHeaders, messageId: string): Promise<CurrentDelivery> {
    const location = await this.scopes.run(
      headers,
      {
        operationId: 'delivery:status:discover',
        locks: (binding) => deliveryTenantLocks(binding.tenantId),
      },
      (context) => this.operation.locate(context, messageId),
    );
    return this.scopes.run(
      headers,
      {
        operationId: 'delivery:status',
        locks: (binding) => deliveryMessageLocks(binding, location, null, false),
      },
      async (context) => (await this.operation.read(context, location, null)).current,
    );
  }
}
export interface OriginalDeliveryLookup {
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly sessionId: string;
  readonly expectedVersion: number;
  readonly expectedAssignmentVersion: number;
  readonly dialogGeneration: number;
  readonly clientKey: string;
}

function originalOutcomeLocks(
  binding: TrustedTenantBinding,
  lookup: OriginalDeliveryLookup,
): LockPlan {
  const { tenantId, actorId } = binding;
  return [
    ...deliveryTenantLocks(tenantId),
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: lookup.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: lookup.subjectId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: actorId + ':' + lookup.clientKey,
      mode: 'exclusive',
    },
  ];
}

function originalSessionGroup(
  { subject, active }: LoadedSessionResource,
  actorId: string,
  lookup: OriginalDeliveryLookup,
): string {
  if (
    subject.version !== lookup.expectedVersion ||
    subject.assignmentVersion !== lookup.expectedAssignmentVersion ||
    subject.dialogGeneration !== lookup.dialogGeneration ||
    subject.archivedAt !== null ||
    active?.id !== lookup.sessionId ||
    active.ownerUserId !== actorId ||
    active.groupId !== subject.currentGroupId
  )
    throw new SessionResourceUnavailableError();
  return active.groupId;
}

@Injectable()
export class DeliveryOriginalOutcomeUseCase {
  constructor(
    private readonly scopes: DeliveryReadScope,
    private readonly policy: OutgoingCommandPolicy,
    private readonly accounts: OutgoingAccountPolicy,
    private readonly repository: DeliveryRecoveryRepository,
  ) {}

  execute(
    headers: PrivateDeliveryHeaders,
    lookup: OriginalDeliveryLookup,
  ): Promise<CurrentOutgoingOutcome> {
    return this.scopes.run(
      headers,
      {
        operationId: 'delivery:outgoing-outcome',
        locks: (binding) => originalOutcomeLocks(binding, lookup),
      },
      (context) => this.read(context, lookup),
    );
  }

  private async read(
    { scope, proof, binding }: DeliveryScopeContext,
    lookup: OriginalDeliveryLookup,
  ): Promise<CurrentOutgoingOutcome> {
    const access = await this.policy.open(scope, proof);
    const resource = await this.policy.current(scope, access, lookup.subjectId);
    const groupId = originalSessionGroup(resource, binding.actorId, lookup);
    const account = await this.accounts.current(scope, lookup.accountId);
    const stored = await this.policy.find(scope, {
      tenantId: binding.tenantId,
      actorUserId: binding.actorId,
      clientKey: lookup.clientKey,
    });
    if (
      stored?.operation !== 'send' ||
      stored.subjectId !== lookup.subjectId ||
      stored.result.kind !== 'outgoing' ||
      stored.result.subjectId !== lookup.subjectId ||
      stored.result.subjectVersion !== lookup.expectedVersion ||
      stored.resultId !== stored.result.messageId
    )
      throw new SessionResourceUnavailableError();

    const result = await this.repository.readOriginal(scope, access.readPlan, {
      origin: stored.result,
      proof,
      accountId: lookup.accountId,
      conversationId: lookup.conversationId,
      effectiveCutoff: account.effectiveCutoff,
      sessionId: lookup.sessionId,
      groupId,
      assignmentVersion: lookup.expectedAssignmentVersion,
      dialogGeneration: lookup.dialogGeneration,
      accountGeneration: account.accountGeneration,
      clientKey: lookup.clientKey,
    });
    if (result === null) throw new SessionResourceUnavailableError();
    return result;
  }
}

@Injectable()
export class DeliveryRetryUseCase {
  constructor(
    private readonly scopes: DeliveryMutationScope,
    private readonly operation: DeliveryRecoveryOperation,
    private readonly lookup: DeliveryRecoveryLookup,
    private readonly evidence: DeliveryEvidenceOperation,
  ) {}
  async execute(
    headers: PrivateDeliveryMutationHeaders,
    input: DeliveryRetryCommand,
    signal: AbortSignal,
  ): Promise<DeliveryRetryView> {
    const command = captureDeliveryRetry(input);
    const prepared = await this.scopes.run(
      headers,
      {
        operationId: 'delivery:retry:inspect:' + randomUUID(),
        locks: (binding) => deliveryMessageLocks(binding, command, command),
      },
      async (context) => {
        const loaded = await this.operation.read(context, command, command);
        const replay = await this.operation.replay(context, command, loaded.current);
        return { ...loaded, replay, binding: context.binding };
      },
    );
    if (prepared.replay) return prepared.replay;
    this.requireFailed(prepared.current, command);
    const attempt = prepared.current.attempts.find(
      (entry) => entry.id === command.expectedAttemptId,
    );
    if (attempt?.failureReason === 'account_disconnected')
      return this.noInitiation(headers, command);
    const snapshot = deliveryAttemptSnapshot(
      prepared.current,
      prepared.binding,
      randomUUID(),
      command,
    );
    return this.observedRetry(headers, command, { snapshot, signal });
  }
  private async observedRetry(
    headers: PrivateDeliveryMutationHeaders,
    command: DeliveryRetryCommand,
    input: Readonly<{ snapshot: DeliveryAttemptSnapshot; signal: AbortSignal }>,
  ): Promise<DeliveryRetryView> {
    try {
      const handle = await this.lookup.observe(headers, input.snapshot, command, input.signal);
      return await this.applyLookup(headers, command, { snapshot: input.snapshot, handle });
    } catch (error: unknown) {
      if (!(error instanceof DomainError)) throw error;
      // A same-key winner can commit after inspection but before preparation/final admission.
      // Re-read only the durable outcome under fresh authorization; never repeat external I/O.
      const replay = await this.scopes.run(
        headers,
        {
          operationId: 'delivery:retry:race-replay:' + randomUUID(),
          locks: (binding) => deliveryMessageLocks(binding, command, command),
        },
        async (context) => {
          const loaded = await this.operation.read(context, command, command);
          return this.operation.replay(context, command, loaded.current);
        },
      );
      if (replay) return replay;
      throw error;
    }
  }
  private requireFailed(current: CurrentDelivery, command: DeliveryRetryCommand): void {
    if (
      !current.projection.retryable ||
      current.origin.currentAttemptId !== command.expectedAttemptId
    )
      throw new DeliveryRecoveryConflictError();
  }
  private noInitiation(
    headers: PrivateDeliveryMutationHeaders,
    command: DeliveryRetryCommand,
  ): Promise<DeliveryRetryView> {
    return this.scopes.run(
      headers,
      {
        operationId: 'delivery:retry:no-initiation:' + randomUUID(),
        locks: (binding) => deliveryMessageLocks(binding, command, command),
      },
      async (context) => {
        const loaded = await this.operation.read(context, command, command);
        const replay = await this.operation.replay(context, command, loaded.current);
        if (replay) return replay;
        this.requireFailed(loaded.current, command);
        return this.operation.retry(context, command, loaded, null);
      },
    );
  }
  private async applyLookup(
    headers: PrivateDeliveryMutationHeaders,
    command: DeliveryRetryCommand,
    observed: Readonly<{ snapshot: DeliveryAttemptSnapshot; handle: object }>,
  ): Promise<DeliveryRetryView> {
    const source = { kind: 'lookup', handle: observed.handle, authorization: null } satisfies {
      readonly kind: 'lookup';
      readonly handle: object;
      readonly authorization: unknown;
    };
    const result = await this.evidence.execute(headers, source, async (context, discovery) => {
      const before = await this.operation.read(context, command, command);
      const replay = await this.operation.replay(context, command, before.current);
      if (replay) return replay;
      const authorization = this.lookup.authorization(context, observed.snapshot, command);
      const applied = await this.evidence.apply(
        context.scope,
        { ...source, authorization },
        discovery,
      );
      const current = await this.operation.read(context, command, command);
      if (!current.current.projection.retryable || !applied.retryReceipt) return null;
      return this.operation.retry(context, command, current, applied.retryReceipt);
    });
    // A genuine contradictory/success fact commits even though no new retry can be admitted.
    if (result === null) throw new DeliveryRecoveryConflictError();
    return result;
  }
}

import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  DialogActionCredentials,
  type PrivateDeliveryMutationHeaders,
} from './private-delivery-credentials.js';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  LocalReadMutationSessionFacade,
  type LocalMutationHeaders,
  type LocalReadMutationPreparation,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DialogSessionsOperation, type StagedSessionCommand } from './dialog-sessions.operation.js';
import {
  DialogSessionsFacade,
  type SessionCommand,
  type SessionCommandResponse,
} from './dialog-sessions.facade.js';

function capture(input: SessionCommand): StagedSessionCommand {
  const command: SessionCommand = Object.freeze({
    subjectId: input.subjectId.toLowerCase(),
    action: input.action,
    idempotencyKey: input.idempotencyKey,
    expectedVersion: input.expectedVersion,
    expectedGeneration: input.expectedGeneration,
    ...(input.expectedAssignmentVersion === undefined
      ? {}
      : { expectedAssignmentVersion: input.expectedAssignmentVersion }),
    ...(input.expectedSessionId === undefined
      ? {}
      : { expectedSessionId: input.expectedSessionId.toLowerCase() }),
    ...(input.claimGroupId === undefined ? {} : { claimGroupId: input.claimGroupId.toLowerCase() }),
    ...(input.resumeArchived === undefined ? {} : { resumeArchived: input.resumeArchived }),
  });
  return Object.freeze({
    ...command,
    newSessionId: randomUUID(),
    intentId: randomUUID(),
    requestHash: createHash('sha256')
      .update(JSON.stringify(['session:' + command.subjectId, command]))
      .digest('hex'),
  });
}
@Injectable()
export class DialogActionMutations implements LocalReadMutationSessionFacade {
  constructor(
    readonly credentials: DialogActionCredentials,
    private readonly local: LocalReadMutationSessionFacade,
  ) {}

  prepare(headers: PrivateDeliveryMutationHeaders): Promise<object> {
    return headers.authorization === undefined
      ? this.local.prepare(headers)
      : this.credentials.prepare(headers);
  }

  async prepareRead(
    headers: PrivateDeliveryMutationHeaders,
  ): Promise<LocalReadMutationPreparation> {
    if (headers.authorization === undefined) return this.local.prepareRead(headers);
    return { kind: 'prepared', intent: await this.credentials.prepare(headers) };
  }

  proof(intent: unknown): object {
    return this.credentials.owns(intent) ? intent : this.local.proof(intent);
  }

  resolve(intent: unknown): TrustedTenantBinding {
    return this.credentials.owns(intent)
      ? this.credentials.resolve(intent)
      : this.local.resolve(intent);
  }

  revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    return this.credentials.owns(intent)
      ? this.credentials.revalidate(scope, intent)
      : this.local.revalidate(scope, intent);
  }

  finish(intent: unknown): void {
    if (!this.credentials.owns(intent)) this.local.finish(intent);
  }
}

@Injectable()
export class DialogSessionsUseCase extends DialogSessionsFacade {
  constructor(
    private readonly mutations: DialogActionMutations,
    private readonly transactions: TransactionRunner,
    private readonly operation: DialogSessionsOperation,
  ) {
    super();
  }

  async execute(
    headers: LocalMutationHeaders,
    input: SessionCommand,
  ): Promise<SessionCommandResponse> {
    const originalHeaders = Object.freeze({ ...headers });
    const command = capture(input);
    const intent = await this.mutations.prepare(originalHeaders);
    try {
      return await this.run(intent, command);
    } finally {
      this.mutations.finish(intent);
    }
  }
  private run(intent: object, command: StagedSessionCommand): Promise<SessionCommandResponse> {
    const binding = this.mutations.resolve(intent);
    const proof = this.mutations.proof(intent);
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'session:' + command.subjectId,
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'shared',
          },
          {
            rank: 30,
            namespace: 'messaging-subject',
            tenantId: binding.tenantId,
            resourceId: command.subjectId,
            mode: 'exclusive',
          },
          {
            rank: 50,
            namespace: 'messaging-command',
            tenantId: binding.tenantId,
            resourceId: binding.actorId + ':' + command.idempotencyKey,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => {
        const principal = await this.mutations.credentials.principal(
          scope,
          proof,
          command.subjectId,
        );
        const result = await this.operation.execute(scope, principal, command);
        await this.mutations.revalidate(scope, intent);
        return result;
      },
    );
  }
}

import { createHash, randomUUID } from 'node:crypto';
import type { CabinetRead } from './private-delivery-credentials.js';
import {
  DialogSessionsOperation,
  type SessionCommand,
  type SessionCommandResponse,
} from './dialog-sessions.operation.js';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { DialogActionCredentials } from './private-delivery-credentials.js';
import { TransactionRunner } from '#platform/database/transaction-runner';
import {
  SessionStateReader,
  SessionResourceUnavailableError,
  type SessionState,
} from './session-state.facade.js';

function cabinetCommandLocks({ tenantId, actorId: actor }: CabinetRead, command: SessionCommand) {
  const subjectId = command.subjectId;
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: actor + ':' + command.idempotencyKey,
      mode: 'exclusive',
    },
  ] as const;
}

@Injectable()
export class GetSessionStateUseCase {
  constructor(
    private readonly authentication: DialogActionCredentials,
    private readonly transactions: TransactionRunner,
    private readonly states: SessionStateReader,
    private readonly access: AccessFacade,
  ) {}
  @Inject(DialogSessionsOperation) private readonly commands: DialogSessionsOperation | null = null;

  async command(read: CabinetRead, input: SessionCommand): Promise<SessionCommandResponse> {
    const operation = this.commands;
    if (!operation) throw new SessionResourceUnavailableError();
    const command = Object.freeze({
      ...input,
      subjectId: input.subjectId.toLowerCase(),
      ...(input.expectedSessionId && { expectedSessionId: input.expectedSessionId.toLowerCase() }),
      ...(input.claimGroupId && { claimGroupId: input.claimGroupId.toLowerCase() }),
    });
    const { proof } = read;
    const { subjectId } = command;
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'session:' + subjectId,
        locks: cabinetCommandLocks(read, command),
      },
      async (scope) => {
        await read.current(scope);
        const response = await operation.execute(
          scope,
          { kind: 'full_iframe', proof },
          {
            ...command,
            newSessionId: randomUUID(),
            intentId: randomUUID(),
            requestHash: createHash('sha256')
              .update(JSON.stringify(['session:' + subjectId, command]))
              .digest('hex'),
          },
        );
        await read.current(scope);
        return response;
      },
    );
  }

  execute(credential: unknown, subjectId: string): Promise<SessionState> {
    const id = subjectId.toLowerCase();
    const { read, tenantId } = this.authentication.session(credential);
    return this.transactions.run(
      {
        admission: read.proof,
        operationId: 'session:read',
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
          { rank: 30, namespace: 'messaging-subject', tenantId, resourceId: id, mode: 'shared' },
        ],
      },
      async (scope) => {
        if (read.kind === 'dialog_iframe')
          await this.authentication.principal(scope, read.proof, id);
        const context = await this.access.resolveCurrentContext(scope, {
          kind: read.kind,
          proof: read.proof,
        });
        const result = await this.states.findInContext(scope, context, id);
        if (result === null) throw new SessionResourceUnavailableError();
        return result;
      },
    );
  }
}

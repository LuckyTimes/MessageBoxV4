import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  AccessReadFacade,
  SessionResourceAuthorityFacade,
  type AccessContextRequest,
  type CheckedAccessReadPlan,
  type CheckedSessionResourcePermission,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DialogSessionRepository } from './dialog-session.repository.js';
import type { MarkReadCommand } from './message-reads.js';
import { MessageReadUnavailableError } from '../domain/message-reads.js';

export interface MessageReadAuthorization {
  readonly permission: object;
  readonly plan: object;
}
@Injectable()
export class MessageReadEligibility {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly authority: SessionResourceAuthorityFacade,
    private readonly sessions: DialogSessionRepository,
  ) {}
  async authorize(
    scope: TransactionScope,
    principal: AccessContextRequest,
    command: MarkReadCommand,
  ): Promise<MessageReadAuthorization> {
    const context = await this.access.resolveCurrentContext(scope, principal);
    const resource = await this.sessions.load(scope, command.subjectId);
    if (resource === null) throw new MessageReadUnavailableError();
    const permission = await this.authority.authorize(scope, context, resource.proof, {
      action: 'mark_read',
      expectedSessionId: command.sessionId,
      expectedGeneration: command.dialogGeneration,
      expectedAssignmentVersion: command.expectedAssignmentVersion,
    });
    const plan = await this.reads.create(scope, context);
    const authorization = Object.freeze({ permission, plan });
    await this.revalidate(scope, authorization);
    return authorization;
  }
  async revalidate(
    scope: TransactionScope,
    authorization: MessageReadAuthorization,
  ): Promise<
    Readonly<{ permission: CheckedSessionResourcePermission; plan: CheckedAccessReadPlan }>
  > {
    const permission = await this.authority.revalidate(scope, authorization.permission);
    const plan = await this.reads.revalidate(scope, authorization.plan);
    if (permission.resource.isArchived) throw new MessageReadUnavailableError();
    return Object.freeze({ permission, plan });
  }
}

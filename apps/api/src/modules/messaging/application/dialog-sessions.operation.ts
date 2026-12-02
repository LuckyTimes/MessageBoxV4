import { Injectable } from '@nestjs/common';
import { AccessFacade, SessionResourceAuthorityFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { matchDialogCommand } from '../domain/dialog-command.js';
import type {
  DialogCommandOutcome,
  DialogCommandIdentity,
  SessionCommandResult,
} from '../domain/dialog-command.js';
import {
  archiveSession,
  SessionConflictError,
  transitionSession,
  type SessionArchiveRequest,
  type SessionTransition,
} from '../domain/dialog-sessions.js';
import { SessionStateReader, SessionResourceUnavailableError } from './session-state.facade.js';
import type { SessionCommand, SessionCommandResponse } from './dialog-sessions.facade.js';
export type { SessionCommand, SessionCommandResponse } from './dialog-sessions.facade.js';
import { DialogSessionRepository } from './dialog-session.repository.js';
import type { LoadedSessionResource } from './dialog-session.repository.js';

export interface StagedSessionCommand extends SessionCommand {
  readonly requestHash: string;
  readonly newSessionId: string;
  readonly intentId: string;
}
function result(resource: LoadedSessionResource): SessionCommandResult {
  return Object.freeze({
    kind: 'session',
    subjectId: resource.subject.id,
    sessionId: resource.active?.id ?? null,
    ownerUserId: resource.active?.ownerUserId ?? null,
    subjectVersion: resource.subject.version,
    assignmentVersion: resource.subject.assignmentVersion,
    dialogGeneration: resource.subject.dialogGeneration,
    currentGroupId: resource.subject.currentGroupId,
  });
}
function outcome(
  identity: DialogCommandIdentity,
  command: StagedSessionCommand,
  loaded: LoadedSessionResource,
): DialogCommandOutcome {
  return {
    ...identity,
    operation: 'session:' + command.subjectId,
    requestHash: command.requestHash,
    subjectId: command.subjectId,
    resultId: command.subjectId,
    result: result(loaded),
  };
}
@Injectable()
export class DialogSessionsOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly authority: SessionResourceAuthorityFacade,
    private readonly sessions: DialogSessionRepository,
    private readonly states: SessionStateReader,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    command: StagedSessionCommand,
  ): Promise<SessionCommandResponse> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const loaded = await this.sessions.load(scope, command.subjectId);
    if (loaded === null) throw new SessionResourceUnavailableError();
    if (
      command.action === 'start' &&
      command.resumeArchived === true &&
      command.expectedAssignmentVersion !== undefined &&
      command.expectedGeneration !== loaded.subject.dialogGeneration
    ) {
      const version = await this.replayResume(scope, context, loaded, {
        ...command,
        expectedAssignmentVersion: command.expectedAssignmentVersion,
      });
      return this.response(scope, proof, version, command.subjectId);
    }
    const version = await this.executeCurrent(scope, context, loaded, command);
    return this.response(scope, proof, version, command.subjectId);
  }
  private async executeCurrent(
    scope: TransactionScope,
    context: object,
    loaded: LoadedSessionResource,
    command: StagedSessionCommand,
  ): Promise<number> {
    const replay = await this.authority.authorizeReplay(scope, context, loaded.proof, {
      expectedGeneration: command.expectedGeneration,
    });
    const checked = await this.authority.revalidateReplay(scope, replay);
    const identity = {
      tenantId: scope.tenantId,
      actorUserId: checked.actorUserId,
      clientKey: command.idempotencyKey,
    };
    const wanted = outcome(identity, command, loaded);
    const existing = await this.sessions.find(scope, identity);
    if (existing !== null) {
      matchDialogCommand(existing, wanted);
      await this.authority.revalidateReplay(scope, replay);
      return existing.result.subjectVersion;
    }
    const grant = await this.authority.authorize(scope, context, loaded.proof, command);
    const permitted = await this.authority.revalidate(scope, grant);
    const transition = transitionSession(loaded.subject, loaded.active, {
      ...command,
      actorUserId: permitted.actorUserId,
      allowedClaimGroupIds: permitted.allowedClaimGroupIds,
      now: new Date().toISOString(),
    });
    await this.authority.revalidate(scope, grant);
    await this.sessions.apply(scope, {
      before: loaded.subject,
      transition,
      intentId: command.intentId,
      reason: command.action,
    });
    const current = await this.sessions.load(scope, command.subjectId);
    if (current === null) throw new SessionResourceUnavailableError();
    await this.sessions.insert(scope, { ...wanted, result: result(current) });
    return current.subject.version;
  }
  private async replayResume(
    scope: TransactionScope,
    context: object,
    loaded: LoadedSessionResource,
    command: StagedSessionCommand & Readonly<{ expectedAssignmentVersion: number }>,
  ): Promise<number> {
    const permission = await this.authority.authorizeResumeReplay(scope, context, loaded.proof, {
      action: 'start',
      resumeArchived: true,
      expectedGeneration: command.expectedGeneration,
      expectedAssignmentVersion: command.expectedAssignmentVersion,
    });
    const checked = await this.authority.revalidateResumeReplay(scope, permission);
    if (checked.resource.subjectId !== command.subjectId)
      throw new SessionResourceUnavailableError();
    const identity = {
      tenantId: scope.tenantId,
      actorUserId: checked.actorUserId,
      clientKey: command.idempotencyKey,
    };
    const existing = await this.sessions.find(scope, identity);
    if (existing === null) throw new SessionConflictError('GENERATION_CONFLICT');
    matchDialogCommand(existing, outcome(identity, command, loaded));
    if (
      existing.resultId !== command.subjectId ||
      existing.result.kind !== 'session' ||
      existing.result.subjectId !== command.subjectId ||
      existing.result.dialogGeneration !== checked.resource.dialogGeneration
    )
      throw new SessionConflictError('GENERATION_CONFLICT');
    const current = await this.authority.revalidateResumeReplay(scope, permission);
    if (current.actorUserId !== checked.actorUserId || current.resource !== checked.resource)
      throw new SessionResourceUnavailableError();
    return existing.result.subjectVersion;
  }
  /**
   * Used by the deletion command after its snapshot and idempotency checks in this scope.
   * The repository requires the exclusive subject fence for both reads and writes.
   */
  async archive(
    scope: TransactionScope,
    proof: unknown,
    request: SessionArchiveRequest,
  ): Promise<SessionTransition> {
    const command = Object.freeze({ ...request });
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    if ((await this.access.currentProjection(scope, context)).role !== 'tenant_admin')
      throw new SessionResourceUnavailableError();
    const loaded = await this.sessions.load(scope, command.subjectId);
    if (loaded === null) throw new SessionResourceUnavailableError();
    const replay = await this.authority.authorizeReplay(scope, context, loaded.proof, command);
    const checked = await this.authority.revalidateReplay(scope, replay);
    const transition = archiveSession(loaded.subject, loaded.active, {
      ...command,
      actorUserId: checked.actorUserId,
      now: new Date().toISOString(),
    });
    await this.sessions.apply(scope, {
      before: loaded.subject,
      transition,
      intentId: command.intentId,
      reason: 'close',
    });
    return transition;
  }

  private async response(
    scope: TransactionScope,
    proof: unknown,
    version: number,
    subjectId: string,
  ): Promise<SessionCommandResponse> {
    const current = await this.states.findCurrent(scope, proof, subjectId);
    if (current === null) throw new SessionResourceUnavailableError();
    return Object.freeze({
      outcome: Object.freeze({ subjectId, version }),
      current,
    });
  }
}

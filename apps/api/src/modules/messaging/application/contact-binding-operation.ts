import { Injectable } from '@nestjs/common';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  ContactBindingConflictError,
  transitionBinding,
  type BindingSubject,
} from '../domain/contact-binding.js';
import {
  matchDialogCommand,
  type DialogCommandIdentity,
  type DialogCommandOutcome,
  type BindingCommandResult,
} from '../domain/dialog-command.js';
import { DialogSessionRepository } from './dialog-session.repository.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';
import {
  ContactBindingRepository,
  type BindingExecution,
  type ContactBindingResponse,
} from './contact-binding.js';
import { ContactBindingPolicy, type AuthorizedBindingResource } from './contact-binding-policy.js';
import { ContactBindingContacts } from './contact-binding-contacts.js';

export class BindingPlanChangedError extends ContactBindingConflictError {
  constructor() {
    super('BINDING_PLAN_CHANGED');
  }
}
interface TargetPreparation {
  readonly execution: BindingExecution;
  readonly source: AuthorizedBindingResource;
  readonly binding: TrustedTenantBinding;
}
interface PreparedTarget {
  readonly target: BindingSubject;
  readonly permission: object;
}
function wantedOutcome(
  existing: DialogCommandOutcome,
  identity: DialogCommandIdentity,
  execution: BindingExecution,
): DialogCommandOutcome {
  return {
    ...existing,
    ...identity,
    operation: 'bind:' + execution.command.conversationId,
    requestHash: execution.requestHash,
    subjectId: execution.command.sourceSubjectId,
  };
}
function versionSnapshot(subject: BindingSubject) {
  return Object.freeze({
    version: subject.state.version,
    assignmentVersion: subject.state.assignmentVersion,
    dialogGeneration: subject.state.dialogGeneration,
  });
}
function bindingResult(
  execution: BindingExecution,
  before: Readonly<{ source: BindingSubject; target: BindingSubject }>,
  transition: ReturnType<typeof transitionBinding>,
): BindingCommandResult {
  return {
    kind: 'binding',
    subjectId: transition.target.id,
    subjectVersion: transition.target.version,
    sourceSubjectId: transition.source.id,
    conversationId: execution.command.conversationId,
    accountId: execution.command.accountId,
    sourceVersion: transition.source.version,
    sourceAssignmentVersion: transition.source.assignmentVersion,
    sourceGeneration: transition.source.dialogGeneration,
    targetAssignmentVersion: transition.target.assignmentVersion,
    targetGeneration: transition.target.dialogGeneration,
    fromGroupId: before.source.state.currentGroupId,
    currentGroupId: transition.target.currentGroupId,
    movedSessionId: transition.moved?.id ?? null,
    closedSessionId: transition.closed?.id ?? null,
    sourceBefore: versionSnapshot(before.source),
    targetBefore: versionSnapshot(before.target),
  };
}
@Injectable()
export class ContactBindingOperation {
  constructor(
    private readonly policy: ContactBindingPolicy,
    private readonly sessions: DialogSessionRepository,
    private readonly repository: ContactBindingRepository,
    private readonly contacts: ContactBindingContacts,
  ) {}
  async execute(
    scope: TransactionScope,
    context: unknown,
    execution: BindingExecution,
  ): Promise<ContactBindingResponse> {
    const binding = await this.policy.identity(scope, context);
    const identity = {
      tenantId: scope.tenantId,
      actorUserId: binding.actorId,
      clientKey: execution.command.idempotencyKey,
    };
    const existing = await this.sessions.find(scope, identity);
    if (existing !== null) {
      matchDialogCommand(existing, wantedOutcome(existing, identity, execution));
      return this.replay(scope, context, { existing, execution });
    }
    return this.first(scope, context, { execution, binding });
  }
  private async replay(
    scope: TransactionScope,
    context: unknown,
    input: Readonly<{ existing: DialogCommandOutcome; execution: BindingExecution }>,
  ): Promise<ContactBindingResponse> {
    const result = input.existing.result;
    if (result.kind !== 'binding') throw new DatabaseUnavailableError();
    if (result.subjectId !== input.execution.targetSubjectId) throw new BindingPlanChangedError();
    await this.policy.load(scope, context, result.subjectId);
    if ((await this.repository.route(scope, input.execution)) !== result.subjectId)
      throw new SessionResourceUnavailableError();
    return this.contacts.response(scope, context, {
      conversationId: result.conversationId,
      targetSubjectId: result.subjectId,
      targetVersion: result.subjectVersion,
    });
  }
  private async first(
    scope: TransactionScope,
    context: unknown,
    input: Readonly<{ execution: BindingExecution; binding: TrustedTenantBinding }>,
  ): Promise<ContactBindingResponse> {
    const { execution, binding } = input,
      command = execution.command;
    const source = await this.policy.load(scope, context, command.sourceSubjectId);
    if ((await this.repository.route(scope, execution)) !== command.sourceSubjectId)
      throw new ContactBindingConflictError('VERSION_CONFLICT');
    if (
      command.target.kind === 'existing' &&
      execution.targetSubjectId === source.subject.id &&
      source.kind === 'contact'
    )
      throw new ContactBindingConflictError('ALREADY_BOUND');
    const prepared = await this.prepareTarget(scope, context, { execution, binding, source });
    const before = {
      source: { kind: source.kind, state: source.subject, active: source.active },
      target: prepared.target,
    };
    const transition = transitionBinding(before.source, before.target, {
      expectedSource: command.expectedSource,
      expectedTarget:
        command.target.kind === 'existing' ? command.target.expected : before.target.state,
      actorUserId: binding.actorId,
      now: new Date().toISOString(),
    });
    await this.policy.revalidate(scope, prepared.permission);
    await this.repository.apply(scope, { execution, transition, sourceKind: source.kind });
    const result = bindingResult(execution, before, transition);
    await this.save(scope, binding, { execution, result });
    return this.contacts.response(scope, context, {
      conversationId: result.conversationId,
      targetSubjectId: result.subjectId,
      targetVersion: result.subjectVersion,
    });
  }
  private save(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: Readonly<{ execution: BindingExecution; result: BindingCommandResult }>,
  ): Promise<void> {
    const command = input.execution.command;
    return this.sessions.insert(scope, {
      tenantId: scope.tenantId,
      actorUserId: binding.actorId,
      clientKey: command.idempotencyKey,
      operation: 'bind:' + command.conversationId,
      requestHash: input.execution.requestHash,
      subjectId: command.sourceSubjectId,
      resultId: input.result.subjectId,
      result: input.result,
    });
  }
  private async prepareTarget(
    scope: TransactionScope,
    context: unknown,
    input: TargetPreparation,
  ): Promise<PreparedTarget> {
    if (input.execution.command.target.kind === 'new')
      return this.createTarget(scope, context, input);
    const target = await this.policy.load(scope, context, input.execution.targetSubjectId);
    const permission = await this.policy.authorize(scope, context, {
      source: input.source,
      target,
    });
    return Object.freeze({
      target: Object.freeze({ kind: target.kind, state: target.subject, active: target.active }),
      permission,
    });
  }
  private async createTarget(
    scope: TransactionScope,
    context: unknown,
    input: TargetPreparation,
  ): Promise<PreparedTarget> {
    const permission = await this.policy.authorize(scope, context, {
      source: input.source,
      target: null,
    });
    if ((await this.repository.kind(scope, input.execution.targetSubjectId)) !== null)
      throw new BindingPlanChangedError();
    await this.contacts.create(scope, context, {
      execution: input.execution,
      sourceResource: input.source.proof,
      sourceGroupId: input.source.subject.currentGroupId,
      binding: input.binding,
    });
    const target = await this.sessions.load(scope, input.execution.targetSubjectId);
    const kind = await this.repository.kind(scope, input.execution.targetSubjectId);
    if (target === null || kind !== 'contact') throw new DatabaseUnavailableError();
    return Object.freeze({
      target: Object.freeze({ kind, state: target.subject, active: target.active }),
      permission,
    });
  }
}

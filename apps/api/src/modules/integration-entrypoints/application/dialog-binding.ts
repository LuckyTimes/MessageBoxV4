import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MessageBoxDialogRevision, type MessageBoxDialogBindRequest } from '@app/contracts';
import { DialogEmbedFacade } from '#modules/integrations';
import { AccessFacade } from '#modules/access';
import {
  ContactBindingFacade,
  prepareContactBinding,
  type ContactBindingCommand,
} from '#modules/messaging';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { dialogCredential, type DialogHeaders } from './dialog-embed-api.js';
class BindingScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}
class BindingSubjectUnavailable extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Resource unavailable.');
  }
}
type DialogPhones = Extract<ContactBindingCommand['target'], { kind: 'new' }>['phones'];
function command(input: MessageBoxDialogBindRequest, phones?: DialogPhones): ContactBindingCommand {
  const b = input.binding,
    t = b.target;
  return {
    conversationId: input.conversationId,
    sourceSubjectId: b.source_subject_id,
    accountId: b.account_id,
    expectedSource: {
      version: b.expected_source_version,
      assignmentVersion: b.expected_source_assignment_version,
      dialogGeneration: b.expected_source_generation,
    },
    idempotencyKey: b.idempotency_key,
    target:
      t.kind === 'existing'
        ? {
            kind: 'existing',
            contactId: t.contact_id,
            expected: {
              version: t.expected_version,
              assignmentVersion: t.expected_assignment_version,
              dialogGeneration: t.expected_generation,
            },
          }
        : { kind: 'new', displayName: t.display_name, phones: phones ?? t.phones },
  };
}
@Injectable()
export class DialogBinding {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly runner: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly bindings: ContactBindingFacade,
  ) {}
  async execute(
    h: DialogHeaders,
    input: MessageBoxDialogBindRequest,
    phones?: DialogPhones,
  ): Promise<unknown> {
    const proof = await this.dialog.bearer(dialogCredential(h, 'Bearer'));
    const b = this.dialog.resolve(proof),
      execution = prepareContactBinding(command(input, phones));
    const locks = bindingPlan(b, execution);
    return this.runner.run(
      { admission: proof, operationId: randomUUID(), locks },
      async (scope) => {
        const s = await this.dialog.current(scope, proof);
        const revision = MessageBoxDialogRevision.safeParse(h.revision);
        if (!revision.success || revision.data !== s.scopeRevision)
          throw new BindingScopeConflict();
        if (s.subjectId !== execution.command.sourceSubjectId)
          throw new BindingSubjectUnavailable();
        const context = await this.access.resolveCurrentContext(scope, {
          kind: 'dialog_iframe',
          proof,
        });
        const result = await this.bindings.executeInScope(scope, context, execution);
        const next = await this.dialog.transition(scope, proof, {
          revision: s.scopeRevision,
          subjectId: result.status === 'bound' ? result.outcome.targetSubjectId : s.subjectId,
          revoked: result.status === 'access_revoked',
        });
        return {
          status: result.status,
          subjectId: next.subjectId,
          scopeRevision: next.scopeRevision,
        };
      },
    );
  }
}

function bindingPlan(
  binding: Readonly<{ tenantId: string; actorId: string }>,
  execution: ReturnType<typeof prepareContactBinding>,
): LockPlan {
  const tenantId = binding.tenantId;
  const locks: LockPlan = [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: execution.command.accountId,
      mode: 'shared',
    },
    ...[...new Set([execution.command.sourceSubjectId, execution.targetSubjectId])]
      .sort()
      .map((id) => ({
        rank: 30 as const,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: id,
        mode: 'exclusive' as const,
      })),
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: binding.actorId + ':' + execution.command.idempotencyKey,
      mode: 'exclusive',
    },
  ];
  return locks;
}

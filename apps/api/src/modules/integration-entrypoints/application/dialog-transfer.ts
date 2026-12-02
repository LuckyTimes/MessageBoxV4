import type { LockPlan } from '#platform/database/transaction-scope';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MessageBoxDialogRevision, type MessageBoxDialogTransferRequest } from '@app/contracts';
import { DialogEmbedFacade } from '#modules/integrations';
import { AccessFacade } from '#modules/access';
import { DialogTransferFacade } from '#modules/messaging';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';
import { dialogCredential, type DialogHeaders } from './dialog-embed-api.js';
class TransferScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}
@Injectable()
export class DialogTransfer {
  constructor(
    private readonly dialog: DialogEmbedFacade,
    private readonly runner: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly transfer: DialogTransferFacade,
  ) {}
  async execute(h: DialogHeaders, input: MessageBoxDialogTransferRequest): Promise<unknown> {
    const proof = await this.dialog.bearer(dialogCredential(h, 'Bearer'));
    const b = this.dialog.resolve(proof);
    return this.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: transferPlan(b, input),
      },
      async (scope) => {
        const s = await this.dialog.current(scope, proof);
        const revision = MessageBoxDialogRevision.safeParse(h.revision);
        if (
          !revision.success ||
          revision.data !== s.scopeRevision ||
          s.subjectId !== input.subjectId
        )
          throw new TransferScopeConflict();
        const context = await this.access.resolveCurrentContext(scope, {
          kind: 'dialog_iframe',
          proof,
        });
        const result = await this.transfer.executeInScope(scope, context, input);
        const next = await this.dialog.transition(scope, proof, {
          revision: s.scopeRevision,
          subjectId: s.subjectId,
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

function transferPlan(
  b: Readonly<{ tenantId: string; actorId: string }>,
  input: MessageBoxDialogTransferRequest,
): LockPlan {
  const tenantId = b.tenantId;
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: input.subjectId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: b.actorId + ':' + input.idempotencyKey,
      mode: 'exclusive',
    },
  ];
}

import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  MessageBoxDialogRevision,
  type MessageBoxDialogBindTargetsQuery,
  type MessageBoxDialogBindTargetsResponse,
} from '@app/contracts';
import { AccessFacade, type CheckedAccessReadPlan } from '#modules/access';
import { DialogEmbedFacade, type DialogState } from '#modules/integrations';
import { ContactBindingTargets } from '#modules/messaging';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { dialogCredential, type DialogHeaders } from './dialog-embed-api.js';
import { DialogBindTargetCursor } from './dialog-bind-target-cursor.js';

class BindTargetScopeChanged extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';

  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}

const pageSize = 50;
type ReadRequest = Readonly<{
  proof: object;
  tenantId: string;
  revision: number;
  query: MessageBoxDialogBindTargetsQuery;
}>;
type PagePlan = Readonly<{ subjectId: string; accountId: string; candidates: readonly string[] }>;

function accessBinding(facts: CheckedAccessReadPlan) {
  return [
    facts.policyVersion,
    facts.actorUserId,
    facts.lifecycleRevision,
    String(facts.membershipRevision),
    String(facts.credentialRevision),
    String(facts.authRevision),
    facts.accessRevision,
    facts.configVersion,
  ];
}

function locks(
  tenantId: string,
  plan?: Readonly<{ subjectId: string; accountId?: string; candidates?: readonly string[] }>,
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'exclusive' },
    ...(plan?.accountId
      ? [
          {
            rank: 20 as const,
            namespace: 'connections-account',
            tenantId,
            resourceId: plan.accountId,
            mode: 'shared' as const,
          },
        ]
      : []),
    ...[...new Set(plan ? [plan.subjectId, ...(plan.candidates ?? [])] : [])].map((resourceId) => ({
      rank: 30 as const,
      namespace: 'messaging-subject',
      tenantId,
      resourceId,
      mode: 'exclusive' as const,
    })),
  ];
}

@Injectable()
export class DialogBindTargetOwners {
  constructor(
    readonly dialog: DialogEmbedFacade,
    readonly access: AccessFacade,
    readonly targets: ContactBindingTargets,
  ) {}
}

@Injectable()
export class DialogBindTargets {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly owners: DialogBindTargetOwners,
    private readonly cursor: DialogBindTargetCursor,
  ) {}

  async read(
    headers: DialogHeaders,
    query: MessageBoxDialogBindTargetsQuery,
  ): Promise<MessageBoxDialogBindTargetsResponse> {
    const revision = MessageBoxDialogRevision.safeParse(headers.revision);
    if (!revision.success) throw new BindTargetScopeChanged();
    const proof = await this.owners.dialog.bearer(dialogCredential(headers, 'Bearer'));
    const request = {
      proof,
      tenantId: this.owners.dialog.resolve(proof).tenantId,
      revision: revision.data,
      query,
    };
    const subjectId = await this.run(request, locks(request.tenantId), async (scope) => {
      const current = await this.current(scope, request);
      return current.subjectId;
    });
    const planned = await this.run(
      request,
      locks(request.tenantId, { subjectId }),
      async (scope) => {
        const current = await this.current(scope, request, subjectId);
        const page = await this.page(scope, request, current);
        return {
          subjectId: current.subjectId,
          accountId: page.selection.accountId,
          candidates: page.rows.slice(0, pageSize).map(({ id }) => id),
        };
      },
    );
    return this.run(request, locks(request.tenantId, planned), (scope) =>
      this.project(scope, request, planned),
    );
  }

  private async project(scope: TransactionScope, request: ReadRequest, planned: PagePlan) {
    const current = await this.current(scope, request, planned.subjectId);
    await this.owners.targets.requireAccount(scope, planned.accountId);
    const page = await this.page(scope, request, current);
    const selected = page.rows.slice(0, pageSize);
    if (
      page.selection.accountId !== planned.accountId ||
      selected.some(({ id }) => !planned.candidates.includes(id))
    )
      throw new BindTargetScopeChanged();
    const targets = await this.owners.targets.project(
      scope,
      page.context,
      page.selection,
      selected,
    );
    await this.current(scope, request, planned.subjectId);
    const last = selected.at(-1);
    return {
      subjectId: current.subjectId,
      scopeRevision: current.scopeRevision,
      targets,
      nextCursor:
        last && page.rows.length > pageSize ? this.cursor.write(last.id, page.binding) : null,
    };
  }

  private async page(scope: TransactionScope, request: ReadRequest, current: DialogState) {
    const { conversationId, q = '', cursor } = request.query;
    const context = await this.owners.access.resolveCurrentContext(scope, {
      kind: 'dialog_iframe',
      proof: request.proof,
    });
    const selection = await this.owners.targets.select(scope, context, {
      subjectId: current.subjectId,
      conversationId,
    });
    const source = selection.source.subject;
    const binding = JSON.stringify([
      request.tenantId,
      current.id,
      current.subjectId,
      current.scopeRevision,
      conversationId,
      selection.accountId,
      q,
      source.version,
      source.assignmentVersion,
      source.dialogGeneration,
      ...accessBinding(selection.facts),
    ]);
    const after = this.cursor.read(cursor, binding);
    const rows = await this.owners.targets.candidates(scope, selection, {
      query: q,
      after,
      limit: pageSize + 1,
    });
    return { rows, selection, context, binding };
  }

  private async current(scope: TransactionScope, request: ReadRequest, subjectId?: string) {
    const current = await this.owners.dialog.current(scope, request.proof);
    if (
      current.scopeRevision !== request.revision ||
      (subjectId !== undefined && current.subjectId !== subjectId)
    )
      throw new BindTargetScopeChanged();
    return current;
  }

  private run<T>(
    request: ReadRequest,
    plan: LockPlan,
    work: (scope: TransactionScope) => Promise<T>,
  ) {
    return this.runner.run(
      { admission: request.proof, operationId: randomUUID(), locks: plan },
      work,
    );
  }
}

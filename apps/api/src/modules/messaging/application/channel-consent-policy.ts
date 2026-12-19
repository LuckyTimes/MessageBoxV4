import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  SessionResourceAuthorityFacade,
  SendEligibilityFacade,
  type CheckedSessionResourcePermission,
  type SessionResourceRequest,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogSessionRepository,
  type LoadedSessionResource,
} from './dialog-session.repository.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';
import type { LoadedTransferData, TransferRoute } from './dialog-transfer.js';
import type { ChannelSelection } from '../domain/dialog-transfer.js';
import { SessionConflictError } from '../domain/dialog-sessions.js';

export interface BoundTransferResource {
  readonly context: object;
  readonly loaded: LoadedSessionResource;
  readonly replay: object;
  readonly actorId: string;
}
interface TransferStateRead {
  readonly context: object;
  readonly loaded: LoadedSessionResource;
}
@Injectable()
export class ChannelConsentPolicy {
  constructor(
    private readonly access: AccessFacade,
    private readonly authority: SessionResourceAuthorityFacade,
    private readonly sessions: DialogSessionRepository,
    private readonly eligibility: SendEligibilityFacade,
  ) {}
  context(
    scope: TransactionScope,
    proof: unknown,
    kind: 'local_cookie' | 'dialog_iframe' | 'full_iframe' = 'local_cookie',
  ): Promise<object> {
    return this.access.resolveCurrentContext(scope, { kind, proof });
  }
  async load(
    scope: TransactionScope,
    context: object,
    input: Readonly<{ subjectId: string; expectedGeneration?: number }>,
  ): Promise<BoundTransferResource> {
    const loaded = await this.sessions.load(scope, input.subjectId);
    if (loaded === null) throw new SessionResourceUnavailableError();
    const replay = await this.authority.authorizeReplay(scope, context, loaded.proof, {
      expectedGeneration: input.expectedGeneration ?? loaded.subject.dialogGeneration,
    });
    const checked = await this.authority.revalidateReplay(scope, replay);
    return Object.freeze({ context, loaded, replay, actorId: checked.actorUserId });
  }
  async authorize(
    scope: TransactionScope,
    bound: BoundTransferResource,
    request: SessionResourceRequest,
  ): Promise<object> {
    const permission = await this.authority.authorize(
      scope,
      bound.context,
      bound.loaded.proof,
      request,
    );
    await this.authority.revalidate(scope, permission);
    return permission;
  }
  revalidate(
    scope: TransactionScope,
    permission: object,
  ): Promise<CheckedSessionResourcePermission> {
    return this.authority.revalidate(scope, permission);
  }
  async loadTransferState(
    scope: TransactionScope,
    context: object,
    subjectId: string,
  ): Promise<TransferStateRead> {
    const loaded = await this.sessions.loadTransferState(scope, context, subjectId);
    if (loaded === null) throw new SessionResourceUnavailableError();
    return { context, loaded };
  }
  targets(
    scope: TransactionScope,
    read: TransferStateRead,
  ): Promise<readonly Readonly<{ id: string; name: string }>[]> {
    return this.authority.transferTargets(scope, read.loaded.proof);
  }
  revalidateTransferState(
    scope: TransactionScope,
    read: TransferStateRead,
  ): Promise<readonly string[] | null> {
    return this.authority.transferStateClaimGroups(scope, read.loaded.proof);
  }
  async transferStateEligible(
    scope: TransactionScope,
    read: TransferStateRead,
    input: Readonly<{ route: TransferRoute; data: LoadedTransferData }>,
  ): Promise<boolean> {
    const claimGroupIds = await this.revalidateTransferState(scope, read);
    if (claimGroupIds === null) return false;
    return this.replyEligible(scope, read, { ...input, claimGroupIds });
  }
  async channel(
    scope: TransactionScope,
    bound: BoundTransferResource,
    input: Readonly<{ selection: ChannelSelection; data: LoadedTransferData }>,
  ): Promise<Extract<CheckedSessionResourcePermission, { action: 'channel_consent' }>> {
    const { selection, data } = input;
    const route = data.routes.find(
      (entry) =>
        entry.conversationId === selection.conversationId &&
        entry.accountId === selection.accountId,
    );
    if (route === undefined) throw new SessionResourceUnavailableError();
    if (bound.loaded.subject.archivedAt !== null) throw new SessionConflictError('DIALOG_ARCHIVED');
    const permission = await this.authorize(scope, bound, {
      ...selection,
      action: 'channel_consent',
    });
    if (!(await this.eligible(scope, bound, { route, data })))
      throw new SessionResourceUnavailableError();
    const checked = await this.authority.revalidate(scope, permission);
    if (checked.action !== 'channel_consent') throw new SessionResourceUnavailableError();
    return checked;
  }
  private async eligible(
    scope: TransactionScope,
    bound: BoundTransferResource,
    input: Readonly<{ route: TransferRoute; data: LoadedTransferData }>,
  ): Promise<boolean> {
    const permission = await this.currentChannelPermission(scope, bound);
    if (permission === null) return false;
    const eligible = await this.replyEligible(scope, bound, {
      ...input,
      claimGroupIds: permission.allowedClaimGroupIds,
    });
    await this.authority.revalidateReplay(scope, bound.replay);
    return eligible;
  }
  private async replyEligible(
    scope: TransactionScope,
    read: TransferStateRead,
    input: Readonly<{
      route: TransferRoute;
      data: LoadedTransferData;
      claimGroupIds: readonly string[];
    }>,
  ): Promise<boolean> {
    const { route, data, claimGroupIds } = input;
    const { subject, active } = read.loaded;
    const linkedAccount = {
      tenantId: scope.tenantId,
      subjectId: subject.id,
      conversationId: route.conversationId,
      accountId: route.accountId,
    };
    const decision = await this.eligibility.replyPolicy(scope, read.context, {
      subjectFacts: {
        tenantId: scope.tenantId,
        subjectId: subject.id,
        kind: data.kind,
        currentGroupId: subject.currentGroupId,
        conversationAccountGroupIds: claimGroupIds,
      },
      linkedAccount,
      originalReplyFacts: route.isOriginal ? linkedAccount : null,
      activeResponsibility:
        active === null
          ? null
          : {
              tenantId: scope.tenantId,
              subjectId: subject.id,
              ownerId: active.ownerUserId,
              isActive: active.endedAt === null,
            },
    });
    const current = await this.access.currentProjection(scope, read.context);
    if (
      decision.accessRevision !== current.accessRevision ||
      decision.accessConfigVersion !== current.configVersion
    )
      throw new SessionResourceUnavailableError();
    return decision.eligible;
  }
  private async currentChannelPermission(
    scope: TransactionScope,
    bound: BoundTransferResource,
  ): Promise<Extract<CheckedSessionResourcePermission, { action: 'channel_consent' }> | null> {
    const subject = bound.loaded.subject,
      active = bound.loaded.active;
    if (active?.ownerUserId !== bound.actorId || subject.archivedAt !== null) return null;
    const permission = await this.authorize(scope, bound, {
      action: 'channel_consent',
      expectedSessionId: active.id,
      expectedAssignmentVersion: subject.assignmentVersion,
      expectedGeneration: subject.dialogGeneration,
    });
    const checked = await this.authority.revalidate(scope, permission);
    if (checked.action !== 'channel_consent') throw new SessionResourceUnavailableError();
    return checked;
  }
}

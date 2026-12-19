import { Injectable } from '@nestjs/common';
import { IntegrationScopeFacade, IntegrationRevocationFacade } from '#modules/access';
import {
  MediaDelivery,
  AttachmentUnavailableError,
  type PreparedMediaDelivery,
  type MediaDeliveryState,
} from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentReads, type CheckedDeliveryRead } from './attachment-reads.js';
import type { DeliveryTarget, DeliverySnapshot } from './media-delivery-authority.js';

export interface IntegratedMediaPrincipal {
  readonly context: unknown;
  readonly integrationProof: unknown;
  readonly revocationContext: unknown;
}
export interface IntegratedMediaRequest {
  readonly target: DeliveryTarget;
  readonly method: 'GET' | 'HEAD';
  readonly surface: 'content' | 'metadata';
}
export interface IntegratedMediaDelivery {
  readonly snapshot: DeliverySnapshot;
  readonly content: PreparedMediaDelivery;
  readonly request: IntegratedMediaRequest;
}
/** Owner supplies fresh genuine admission and ordered fences for each invocation.
 * A returned preparation grants no publication outside publishInScope. */
@Injectable()
export class MediaDeliverySessions {
  private readonly preparations = new WeakSet<object>();
  constructor(
    private readonly reads: AttachmentReads,
    private readonly integrations: IntegrationScopeFacade,
    private readonly revocation: IntegrationRevocationFacade,
    private readonly media: MediaDelivery,
  ) {}
  private async authorize(
    scope: TransactionScope,
    principal: IntegratedMediaPrincipal,
    request: IntegratedMediaRequest,
  ): Promise<Readonly<{ checked: CheckedDeliveryRead; permission: object }>> {
    const checked = await this.reads.authorizeDelivery(
      scope,
      principal.context,
      request.target,
      request.surface === 'metadata' ? request.target.attachmentId : undefined,
    );
    const pathTemplate =
      '/api/v1/subjects/:subjectId/attachments/:attachmentId' +
      (request.surface === 'content' ? '/content' : '');
    const permission = await this.integrations.authorize(
      scope,
      principal.integrationProof,
      {
        operation: 'media_read',
        method: request.method,
        pathTemplate,
        subjectId: request.target.subjectId,
        messageIds: request.target.messageId === null ? [] : [request.target.messageId],
      },
      { readPlan: checked.plan, resourcePermission: checked.permission },
    );
    return { checked, permission };
  }
  async prepareInScope(
    scope: TransactionScope,
    principal: IntegratedMediaPrincipal,
    input: Readonly<{ request: IntegratedMediaRequest; range: string | undefined }>,
  ): Promise<IntegratedMediaDelivery> {
    if (input.request.surface !== 'content') throw new AttachmentUnavailableError();
    const range = input.range;
    const request = Object.freeze({
      ...input.request,
      target: Object.freeze({ ...input.request.target }),
    });
    const { checked, permission } = await this.authorize(scope, principal, request);
    const continuation = await this.revocation.capture(scope, principal.revocationContext, 'media');
    try {
      const content = await this.media.prepare(scope, checked.authority, {
        id: request.target.attachmentId,
        range: request.method === 'HEAD' ? undefined : range,
      });
      await this.reads.revalidateDelivery(scope, checked);
      await this.integrations.revalidate(scope, permission);
      await this.revocation.checkpoint(scope, continuation, 'media');
      const active = Object.freeze({
        content,
        request,
        snapshot: Object.freeze({ continuation, stamp: checked.stamp, target: request.target }),
      });
      this.preparations.add(active);
      return active;
    } catch (error) {
      this.revocation.retire(continuation);
      throw error;
    }
  }
  async publishInScope(
    scope: TransactionScope,
    principal: IntegratedMediaPrincipal,
    input: Readonly<{ active: IntegratedMediaDelivery; write: () => boolean }>,
  ): Promise<boolean> {
    const { active } = input;
    if (!this.preparations.has(active)) throw new AttachmentUnavailableError();
    await this.revocation.checkpoint(scope, active.snapshot.continuation, 'media');
    const { checked, permission } = await this.authorize(scope, principal, active.request);
    if (checked.stamp !== active.snapshot.stamp) throw new AttachmentUnavailableError();
    const state = await this.media.describe(
      scope,
      checked.authority,
      active.request.target.attachmentId,
    );
    if (state.state !== 'available') throw new AttachmentUnavailableError();
    await this.reads.revalidateDelivery(scope, checked);
    await this.integrations.revalidate(scope, permission);
    await this.revocation.checkpoint(scope, active.snapshot.continuation, 'media');
    return input.write();
  }
  async describeInScope(
    scope: TransactionScope,
    principal: IntegratedMediaPrincipal,
    input: Readonly<{
      request: IntegratedMediaRequest;
      publish: (state: MediaDeliveryState) => void;
    }>,
  ): Promise<void> {
    if (input.request.surface !== 'metadata' || input.request.method !== 'GET')
      throw new AttachmentUnavailableError();
    const { checked, permission } = await this.authorize(scope, principal, input.request);
    const state = await this.media.describe(
      scope,
      checked.authority,
      input.request.target.attachmentId,
    );
    await this.reads.revalidateDelivery(scope, checked);
    await this.integrations.revalidate(scope, permission);
    input.publish(state);
  }
  close(active: IntegratedMediaDelivery): void {
    if (!this.preparations.delete(active)) throw new AttachmentUnavailableError();
    this.revocation.retire(active.snapshot.continuation);
  }
}

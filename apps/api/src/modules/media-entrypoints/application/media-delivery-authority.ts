import { Injectable } from '@nestjs/common';
import { AccessFacade, RevocationFacade } from '#modules/access';
import {
  MediaDelivery,
  AttachmentUnavailableError,
  type PreparedMediaDelivery,
  type MediaDeliveryState,
} from '#modules/media';
import type { MessageResourceTarget } from '#modules/messaging';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentReads } from './attachment-reads.js';

export interface DeliveryTarget extends MessageResourceTarget {
  readonly attachmentId: string;
}
export interface DeliverySnapshot {
  readonly continuation: object;
  readonly stamp: string;
  readonly target: DeliveryTarget;
}
@Injectable()
export class MediaDeliveryAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AttachmentReads,
    private readonly revocation: RevocationFacade,
    private readonly media: MediaDelivery,
  ) {}
  async discover(
    scope: TransactionScope,
    proof: unknown,
    target: DeliveryTarget,
  ): Promise<readonly string[]> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    return this.reads.discover(scope, context, target);
  }
  async prepare(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      target: DeliveryTarget;
      range: string | undefined;
    }>,
  ): Promise<Readonly<{ snapshot: DeliverySnapshot; content: PreparedMediaDelivery }>> {
    const request = { kind: 'local_cookie' as const, proof };
    const context = await this.access.resolveCurrentContext(scope, request);
    const continuation = await this.revocation.capture(scope, request, 'media');
    try {
      const checked = await this.reads.authorizeDelivery(scope, context, input.target);
      const content = await this.media.prepare(scope, checked.authority, {
        id: input.target.attachmentId,
        range: input.range,
      });
      await this.reads.revalidateDelivery(scope, checked);
      await this.revocation.checkpoint(scope, continuation, 'media');
      return { snapshot: { continuation, stamp: checked.stamp, target: input.target }, content };
    } catch (error) {
      this.revocation.retire(continuation);
      throw error;
    }
  }
  async checkpoint(
    scope: TransactionScope,
    proof: unknown,
    snapshot: DeliverySnapshot,
  ): Promise<void> {
    await this.revocation.checkpoint(scope, snapshot.continuation, 'media');
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const checked = await this.reads.authorizeDelivery(scope, context, snapshot.target);
    if (checked.stamp !== snapshot.stamp) throw new AttachmentUnavailableError();
    const state = await this.media.describe(scope, checked.authority, snapshot.target.attachmentId);
    if (state.state !== 'available') throw new AttachmentUnavailableError();
    await this.reads.revalidateDelivery(scope, checked);
    await this.revocation.checkpoint(scope, snapshot.continuation, 'media');
  }
  async describe(
    scope: TransactionScope,
    proof: unknown,
    target: DeliveryTarget,
  ): Promise<MediaDeliveryState> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const checked = await this.reads.authorizeDelivery(scope, context, target, target.attachmentId);
    const state = await this.media.describe(scope, checked.authority, target.attachmentId);
    await this.reads.revalidateDelivery(scope, checked);
    return state;
  }
  retire(snapshot: DeliverySnapshot): void {
    this.revocation.retire(snapshot.continuation);
  }
}

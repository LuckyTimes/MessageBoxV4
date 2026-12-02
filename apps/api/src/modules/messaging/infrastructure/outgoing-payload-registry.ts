import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  OutgoingPayloadParticipant,
  OutgoingPayloadRegistration,
  type OutgoingPayloadContext,
  type OutgoingPayloadLimits,
  type AuthorizedOutgoingAttachment,
} from '../application/outgoing-command-payload.js';
import type {
  OutgoingAttachmentAuthority,
  OutgoingAttachmentBinding,
} from '../application/outgoing-attachment-binding.js';

@Injectable()
export class OutgoingPayloadRegistry
  extends OutgoingPayloadParticipant
  implements OutgoingPayloadRegistration
{
  private participant: OutgoingPayloadParticipant | undefined;
  register(participant: OutgoingPayloadParticipant): void {
    if (
      this.participant ||
      participant === this ||
      participant.bindAttachment === OutgoingPayloadParticipant.prototype.bindAttachment
    )
      throw new DatabaseUnavailableError();
    this.participant = participant;
  }
  limits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<OutgoingPayloadLimits> {
    return (
      this.participant?.limits(scope, context, authority) ?? Promise.resolve({ kind: 'unknown' })
    );
  }
  attachment(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<AuthorizedOutgoingAttachment> {
    if (!this.participant) return Promise.reject(new DatabaseUnavailableError());
    return this.participant.attachment(scope, context, id, authority);
  }
  override bindAttachment(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    if (!this.participant) return Promise.reject(new DatabaseUnavailableError());
    return this.participant.bindAttachment(scope, authority, item);
  }
}

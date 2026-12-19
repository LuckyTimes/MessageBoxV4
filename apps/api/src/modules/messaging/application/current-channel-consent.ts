import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ChannelConsentFacade,
  DialogTransferRepository,
  type CallPeerRequest,
  type DirectCallPeer,
} from './dialog-transfer.js';
import { MessageResourceReferencesFacade } from './message-resource-references.facade.js';
import { ChannelConsentPolicy } from './channel-consent-policy.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';
import {
  ChannelConsentError,
  requireConsentMatch,
  type ChannelSelection,
  type ConsentReference,
} from '../domain/dialog-transfer.js';

function capture(
  input: ChannelSelection & Partial<ConsentReference>,
): ChannelSelection & Partial<ConsentReference> {
  return Object.freeze({
    subjectId: input.subjectId.toLowerCase(),
    expectedAssignmentVersion: input.expectedAssignmentVersion,
    expectedGeneration: input.expectedGeneration,
    expectedSessionId: input.expectedSessionId.toLowerCase(),
    conversationId: input.conversationId.toLowerCase(),
    accountId: input.accountId.toLowerCase(),
    ...(input.consentId === undefined ? {} : { consentId: input.consentId.toLowerCase() }),
    ...(input.consentVersion === undefined ? {} : { consentVersion: input.consentVersion }),
  });
}
@Injectable()
export class CurrentChannelConsent extends ChannelConsentFacade {
  constructor(
    private readonly policy: ChannelConsentPolicy,
    private readonly transfers: DialogTransferRepository,
    private readonly references: MessageResourceReferencesFacade,
  ) {
    super();
  }
  async requireCurrent(
    scope: TransactionScope,
    context: unknown,
    input: ChannelSelection & Partial<ConsentReference>,
  ): Promise<void> {
    return this.checkCurrent(scope, context, capture(input));
  }
  async requireCallReadTarget(
    scope: TransactionScope,
    reference: object,
    selection: ChannelSelection,
  ): Promise<DirectCallPeer> {
    const wanted = capture(selection);
    const current = await this.references.revalidate(scope, reference);
    if (
      current.tenantId !== scope.tenantId ||
      current.subjectId !== wanted.subjectId ||
      current.dialogGeneration !== wanted.expectedGeneration ||
      current.assignmentVersion !== wanted.expectedAssignmentVersion ||
      current.activeSessionId !== wanted.expectedSessionId
    )
      throw new SessionResourceUnavailableError();
    const peer = await this.transfers.findDirectCallPeer(scope, wanted);
    if (!peer) throw new SessionResourceUnavailableError();
    return peer;
  }
  async requireCurrentCallPeer(
    scope: TransactionScope,
    context: unknown,
    input: CallPeerRequest,
  ): Promise<DirectCallPeer> {
    const wanted = capture(input);
    const direction = input.direction;
    const observed = direction === 'incoming' ? { ...input.observed } : null;
    await this.checkCurrent(scope, context, wanted);
    const peer = await this.transfers.findDirectCallPeer(scope, wanted);
    if (
      peer === null ||
      (direction !== 'outgoing' &&
        (observed?.tenantId !== scope.tenantId ||
          observed.accountId !== wanted.accountId ||
          observed.externalId !== peer.externalId))
    )
      throw new SessionResourceUnavailableError();
    return peer;
  }
  private async checkCurrent(
    scope: TransactionScope,
    context: unknown,
    wanted: ChannelSelection & Partial<ConsentReference>,
  ): Promise<void> {
    if (typeof context !== 'object' || context === null)
      throw new SessionResourceUnavailableError();
    const bound = await this.policy.load(scope, context, wanted);
    const data = await this.transfers.load(
      scope,
      wanted.subjectId,
      bound.loaded.subject.assignmentVersion,
    );
    const checked = await this.policy.channel(scope, bound, { selection: wanted, data });
    if (!data.requiresAck) return;
    if (wanted.consentId === undefined || wanted.consentVersion === undefined)
      throw new ChannelConsentError('CHANNEL_CHOICE_REQUIRED');
    const stored = await this.transfers.consent(scope, wanted.subjectId, bound.actorId);
    requireConsentMatch(stored, {
      ...wanted,
      consentId: wanted.consentId,
      consentVersion: wanted.consentVersion,
    });
    if (stored?.authorityStamp !== checked.authorityStamp)
      throw new ChannelConsentError('CONSENT_SUPERSEDED');
    const latest = await this.policy.channel(scope, bound, { selection: wanted, data });
    if (stored.authorityStamp !== latest.authorityStamp)
      throw new ChannelConsentError('CONSENT_SUPERSEDED');
  }
}

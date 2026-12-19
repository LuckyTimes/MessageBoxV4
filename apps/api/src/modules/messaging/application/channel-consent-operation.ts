import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DialogSessionRepository } from './dialog-session.repository.js';
import {
  DialogTransferRepository,
  type ConsentCommand,
  type ConsentResponse,
} from './dialog-transfer.js';
import type { DialogActionPrincipal } from './private-delivery-credentials.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';
import { ChannelConsentPolicy } from './channel-consent-policy.js';
import { ChannelConsentError, nextTransferVersion } from '../domain/dialog-transfer.js';
import type { ChannelConsent } from '../domain/dialog-transfer.js';
import {
  matchDialogCommand,
  type DialogCommandOutcome,
  type DialogCommandIdentity,
} from '../domain/dialog-command.js';

export interface StagedConsentCommand extends ConsentCommand {
  readonly requestHash: string;
  readonly consentId: string;
}
function consentOutcome(
  identity: DialogCommandIdentity,
  command: StagedConsentCommand,
  version: number,
  consent?: ChannelConsent,
): DialogCommandOutcome {
  return {
    ...identity,
    operation: 'channel-consent:' + command.subjectId,
    requestHash: command.requestHash,
    subjectId: command.subjectId,
    resultId: command.subjectId,
    result: {
      kind: 'channel_consent',
      subjectId: command.subjectId,
      subjectVersion: version,
      consentId: consent?.consentId ?? command.consentId,
      consentVersion: consent?.consentVersion ?? 1,
    },
  };
}
function createConsent(
  command: StagedConsentCommand,
  identity: DialogCommandIdentity,
  stamp: string,
  previous: ChannelConsent | null,
): ChannelConsent {
  return Object.freeze({
    subjectId: command.subjectId,
    tenantId: identity.tenantId,
    actorUserId: identity.actorUserId,
    consentId: command.consentId,
    consentVersion: nextTransferVersion(previous?.consentVersion ?? 0),
    authorityStamp: stamp,
    expectedAssignmentVersion: command.expectedAssignmentVersion,
    expectedGeneration: command.expectedGeneration,
    expectedSessionId: command.expectedSessionId,
    conversationId: command.conversationId,
    accountId: command.accountId,
  });
}
function replayConsent(
  existing: DialogCommandOutcome,
  previous: ChannelConsent | null,
  stamp: string,
): ConsentResponse {
  if (
    existing.result.kind !== 'channel_consent' ||
    previous?.consentId !== existing.result.consentId ||
    previous.consentVersion !== existing.result.consentVersion ||
    previous.authorityStamp !== stamp
  )
    throw new ChannelConsentError('CONSENT_SUPERSEDED');
  return response(previous);
}
function response(consent: ChannelConsent): ConsentResponse {
  return Object.freeze({
    consentId: consent.consentId,
    consentVersion: consent.consentVersion,
    assignmentVersion: consent.expectedAssignmentVersion,
    accountId: consent.accountId,
  });
}
@Injectable()
export class ChannelConsentOperation {
  constructor(
    private readonly policy: ChannelConsentPolicy,
    private readonly sessions: DialogSessionRepository,
    private readonly transfers: DialogTransferRepository,
  ) {}
  async execute(
    scope: TransactionScope,
    principal: DialogActionPrincipal,
    command: StagedConsentCommand,
  ): Promise<ConsentResponse> {
    const context = await this.policy.context(scope, principal.proof, principal.kind);
    const bound = await this.policy.load(scope, context, command);
    const data = await this.transfers.load(
      scope,
      command.subjectId,
      bound.loaded.subject.assignmentVersion,
    );
    if (principal.kind === 'dialog_iframe' && !data.requiresAck)
      throw new SessionResourceUnavailableError();
    const checked = await this.policy.channel(scope, bound, { selection: command, data });
    const identity = {
      tenantId: scope.tenantId,
      actorUserId: bound.actorId,
      clientKey: command.idempotencyKey,
    };
    const wanted = consentOutcome(identity, command, bound.loaded.subject.version);
    const existing = await this.sessions.find(scope, identity);
    const previous = await this.transfers.consent(scope, command.subjectId, bound.actorId);
    if (existing !== null) {
      matchDialogCommand(existing, wanted);
      return replayConsent(existing, previous, checked.authorityStamp);
    }
    const consent = createConsent(command, identity, checked.authorityStamp, previous);
    await this.policy.channel(scope, bound, { selection: command, data });
    await this.transfers.saveConsent(scope, consent);
    await this.sessions.insert(
      scope,
      consentOutcome(identity, command, bound.loaded.subject.version, consent),
    );
    return response(consent);
  }
}

import { PrivateDeliveryCredentials } from './private-delivery-credentials.js';
import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade, SessionResourceAuthorityFacade } from '#modules/access';
import {
  ConnectionFacade,
  HistoryAccountsFacade,
  type ProviderOperationCapabilities,
} from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { OutgoingCommand } from '../domain/outgoing-command.js';
import type { OutgoingPayloadContext, OutgoingPayloadLimits } from './outgoing-command-payload.js';
import { UnsupportedOutgoingPayloadError } from './outgoing-attachment-binding.js';
import {
  DialogCommandConflictError,
  type DialogCommandIdentity,
  type DialogCommandOutcome,
} from '../domain/dialog-command.js';
import { SessionConflictError } from '../domain/dialog-sessions.js';
import { requireConsentMatch, type ChannelConsent } from '../domain/dialog-transfer.js';
import {
  DialogSessionRepository,
  type LoadedSessionResource,
} from './dialog-session.repository.js';
import { ChannelConsentFacade, DialogTransferRepository } from './dialog-transfer.js';
import { SessionResourceUnavailableError } from './session-state.facade.js';

export interface OutgoingAccess {
  readonly context: object;
  readonly readPlan: object;
  readonly actorId: string;
  readonly tenantId: string;
  readonly requireSubject: (subjectId: string) => Promise<void>;
}
@Injectable()
export class OutgoingRequestAccess {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly credentials: PrivateDeliveryCredentials,
  ) {}
  async open(scope: TransactionScope, proof: unknown): Promise<OutgoingAccess> {
    const context = await this.access.resolveCurrentContext(scope, {
      kind: this.credentials.kind(proof),
      proof,
    });
    const readPlan = await this.reads.create(scope, context);
    const checked = await this.reads.revalidate(scope, readPlan);
    return Object.freeze({
      context,
      readPlan,
      actorId: checked.actorUserId,
      tenantId: checked.tenantId,
      requireSubject: (subjectId: string) =>
        this.credentials.requireSubject(scope, proof, subjectId),
    });
  }
}
@Injectable()
export class OutgoingCommandPolicy {
  constructor(
    private readonly request: OutgoingRequestAccess,
    private readonly reads: AccessReadFacade,
    private readonly sessions: DialogSessionRepository,
    private readonly resources: SessionResourceAuthorityFacade,
  ) {}
  open(scope: TransactionScope, proof: unknown): Promise<OutgoingAccess> {
    return this.request.open(scope, proof);
  }
  find(
    scope: TransactionScope,
    identity: DialogCommandIdentity,
  ): Promise<DialogCommandOutcome | null> {
    return this.sessions.find(scope, identity);
  }
  async current(
    scope: TransactionScope,
    bound: OutgoingAccess,
    subjectId: string,
  ): Promise<LoadedSessionResource> {
    await bound.requireSubject(subjectId);
    const checked = await this.reads.revalidate(scope, bound.readPlan);
    const loaded = await this.sessions.load(scope, subjectId);
    if (
      loaded === null ||
      checked.actorUserId !== bound.actorId ||
      loaded.subject.tenantId !== bound.tenantId
    )
      throw new SessionResourceUnavailableError();
    await this.resources.authorizeReplay(scope, bound.context, loaded.proof, {
      expectedGeneration: loaded.subject.dialogGeneration,
    });
    return loaded;
  }
  async requireNew(
    scope: TransactionScope,
    bound: OutgoingAccess,
    command: OutgoingCommand,
  ): Promise<LoadedSessionResource> {
    const loaded = await this.current(scope, bound, command.subjectId);
    requireNewState(loaded, bound.actorId, command);
    return loaded;
  }
}
function requireNewState(loaded: LoadedSessionResource, actorId: string, command: OutgoingCommand) {
  const { subject } = loaded;
  if (subject.version !== command.expectedVersion)
    throw new SessionConflictError('VERSION_CONFLICT');
  if (subject.assignmentVersion !== command.expectedAssignmentVersion)
    throw new SessionConflictError('ASSIGNMENT_CONFLICT');
  if (subject.dialogGeneration !== command.dialogGeneration)
    throw new SessionConflictError('GENERATION_CONFLICT');
  if (subject.archivedAt !== null) throw new SessionConflictError('DIALOG_ARCHIVED');
  requireActiveOwner(loaded, actorId, command);
}
function requireActiveOwner(
  loaded: LoadedSessionResource,
  actorId: string,
  command: OutgoingCommand,
): void {
  const { subject, active } = loaded;
  if (
    active?.id !== command.sessionId ||
    active.ownerUserId !== actorId ||
    active.endedAt !== null ||
    active.subjectId !== subject.id ||
    active.tenantId !== subject.tenantId ||
    active.groupId !== subject.currentGroupId
  )
    throw new SessionConflictError('OWNERSHIP_CHANGED');
}
export interface OutgoingAccount {
  readonly accountId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly accountGeneration: number;
  readonly accountConfigVersion: number;
  readonly nativeConnected: boolean | null;
  readonly effectiveCutoff: string;
}
export interface OutgoingNewAccount {
  readonly account: OutgoingAccount;
  readonly consent: ChannelConsent | null;
}
@Injectable()
export class OutgoingAccountPolicy {
  private readonly authorizedSelections = new WeakMap<
    TransactionScope,
    WeakMap<OutgoingCommand, string>
  >();

  constructor(
    private readonly connections: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
    private readonly channels: ChannelConsentFacade,
    private readonly transfers: DialogTransferRepository,
  ) {}
  async current(
    scope: TransactionScope,
    accountId: string,
    replay = false,
  ): Promise<OutgoingAccount> {
    const account = await this.available(scope, accountId, replay);
    const metadata = (await this.histories.read(scope, { accountIds: [account.id] }))[0];
    if (
      metadata?.accountId !== account.id ||
      metadata.accountGeneration !== account.accountGeneration ||
      metadata.configVersion !== account.configVersion ||
      metadata.effectiveCutoff === null
    )
      throw new DatabaseUnavailableError();
    return Object.freeze({
      accountId: account.id,
      provider: account.provider,
      accountGeneration: account.accountGeneration,
      accountConfigVersion: account.configVersion,
      nativeConnected: account.nativeConnected,
      effectiveCutoff: metadata.effectiveCutoff,
    });
  }
  private async available(scope: TransactionScope, accountId: string, exactReplay: boolean) {
    const account = await this.connections.findCurrent(scope, accountId);
    if (account?.archived && exactReplay) throw new DialogCommandConflictError();
    if (account === null || account.archived || !account.enabled)
      throw new SessionResourceUnavailableError();
    return account;
  }
  async currentForAttachment(
    scope: TransactionScope,
    bound: OutgoingAccess,
    command: OutgoingCommand,
  ): Promise<OutgoingAccount> {
    // Both callers hold the same tenant, account and subject fences. Reuse only
    // this exact command's selection check, and reload the current account.
    if (this.authorizedSelections.get(scope)?.get(command) !== bound.actorId)
      return (await this.requireNew(scope, bound, command)).account;
    const account = await this.current(scope, command.accountId);
    if (account.nativeConnected !== true) throw new SessionResourceUnavailableError();
    return account;
  }
  async requireNew(
    scope: TransactionScope,
    bound: OutgoingAccess,
    command: OutgoingCommand,
  ): Promise<OutgoingNewAccount> {
    const checked = await this.authorizeNew(scope, bound, command);
    let selections = this.authorizedSelections.get(scope);
    if (!selections) {
      selections = new WeakMap();
      this.authorizedSelections.set(scope, selections);
    }
    selections.set(command, bound.actorId);
    return checked;
  }
  private async authorizeNew(
    scope: TransactionScope,
    bound: OutgoingAccess,
    command: OutgoingCommand,
  ): Promise<OutgoingNewAccount> {
    const account = await this.current(scope, command.accountId);
    if (account.nativeConnected !== true) throw new SessionResourceUnavailableError();
    const { subjectId, expectedAssignmentVersion, consent } = command;
    const reference = consent && { consentId: consent.id, consentVersion: consent.version };
    const selection = {
      subjectId,
      expectedAssignmentVersion,
      expectedGeneration: command.dialogGeneration,
      expectedSessionId: command.sessionId,
      conversationId: command.conversationId,
      accountId: command.accountId,
      ...reference,
    };
    await this.channels.requireCurrent(scope, bound.context, selection);
    const data = await this.transfers.load(scope, subjectId, expectedAssignmentVersion);
    if (!data.requiresAck) {
      // The worker must reconstruct the same canonical command from the outbox.
      if (reference) throw new SessionConflictError('CONSENT_SUPERSEDED');
      return Object.freeze({ account, consent: null });
    }
    if (!reference) throw new SessionConflictError('CHANNEL_CHOICE_REQUIRED');
    const stored = await this.transfers.consent(scope, subjectId, bound.actorId);
    requireConsentMatch(stored, { ...selection, ...reference });
    if (stored === null) throw new DatabaseUnavailableError();
    return Object.freeze({ account, consent: stored });
  }
}

function matchesVoiceRoute(
  route: ProviderOperationCapabilities['route'],
  context: OutgoingPayloadContext,
): boolean {
  return (
    route.operation === 'message.voice' &&
    route.tenantId === context.tenantId &&
    route.actorId === context.actorId &&
    route.subjectId === context.subjectId &&
    route.conversationId === context.conversationId &&
    route.accountId === context.accountId &&
    route.provider === context.provider &&
    route.accountGeneration === context.accountGeneration &&
    route.dialogGeneration === context.dialogGeneration
  );
}

function reviewedVoiceBytes(facts: ProviderOperationCapabilities): number {
  const limit = facts.byteLimit;
  if (
    facts.route.provider !== 'whatsapp' ||
    limit.operation !== 'message.voice' ||
    limit.provenance !== 'source_preservation' ||
    limit.source !== 'D05-r3:WA-voice16MiB:c514894' ||
    limit.bytes === null ||
    !Number.isSafeInteger(limit.bytes) ||
    limit.bytes <= 0
  )
    throw new UnsupportedOutgoingPayloadError();
  return limit.bytes;
}

export type ObservedVoiceLimits = Readonly<{
  kind: 'known';
  textCharacters: number;
  documents: false;
  voice: true;
  voiceBytes: number;
}>;

export function observedVoiceLimits(
  context: OutgoingPayloadContext,
  facts: ProviderOperationCapabilities,
): ObservedVoiceLimits {
  if (!matchesVoiceRoute(facts.route, context)) throw new DatabaseUnavailableError();
  if (facts.availability !== 'observed' || facts.fact.support !== true)
    throw new UnsupportedOutgoingPayloadError();
  return Object.freeze({
    kind: 'known',
    textCharacters: facts.maxTextCharacters ?? 65536,
    documents: false,
    voice: true,
    voiceBytes: reviewedVoiceBytes(facts),
  });
}

export function requireObservedVoiceBytes(
  bytes: number,
  limits: OutgoingPayloadLimits | ObservedVoiceLimits,
): void {
  if ('voiceBytes' in limits && bytes > limits.voiceBytes)
    throw new UnsupportedOutgoingPayloadError();
}

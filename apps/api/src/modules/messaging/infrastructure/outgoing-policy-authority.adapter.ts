import { PrivateDeliveryCredentials } from '../application/private-delivery-credentials.js';
import { workspaceKind } from '../application/cabinet-credentials.js';
import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import {
  ConnectionFacade,
  ScopedOutboundPolicyAuthority,
  scopedOutboundPolicyProvider,
  type ProviderAccount,
  type ScopedOutboundPolicySource,
} from '#modules/connections';
import { LocalAuthenticationFacade, LocalCookieAuthenticationFacade } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import { ChannelConsentFacade } from '../application/dialog-transfer.js';
import type { LoadedSessionResource } from '../application/dialog-session.repository.js';
import {
  OutboundPolicySelection,
  ReadOutgoingPolicyUseCase,
  OutgoingCommandUseCase,
  type OutgoingPolicyTarget,
} from '../application/outgoing-command.js';
import { OutgoingCommandPolicy } from '../application/outgoing-command-policy.js';
import { OutgoingCommandRepository } from '../application/outgoing-command.repository.js';
import { SessionResourceUnavailableError } from '../application/session-state.facade.js';

function locks(tenantId: string, target: OutgoingPolicyTarget): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: target.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: target.subjectId,
      mode: 'exclusive',
    },
  ];
}

function requireCurrentReply(
  { subject, active }: LoadedSessionResource,
  actorId: string,
  target: OutgoingPolicyTarget,
): void {
  if (
    subject.archivedAt !== null ||
    subject.version !== target.expectedVersion ||
    subject.assignmentVersion !== target.expectedAssignmentVersion ||
    subject.dialogGeneration !== target.expectedGeneration ||
    active?.id !== target.expectedSessionId ||
    active.ownerUserId !== actorId ||
    active.endedAt !== null ||
    active.groupId !== subject.currentGroupId
  ) {
    throw new SessionResourceUnavailableError();
  }
}

function authorityRevision(access: CheckedAccessReadPlan, target: OutgoingPolicyTarget): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        access.lifecycleRevision,
        String(access.membershipRevision),
        String(access.credentialRevision),
        String(access.authRevision),
        access.accessRevision,
        access.configVersion,
        target.consentId ?? null,
        target.consentVersion ?? null,
      ]),
    )
    .digest('hex');
}

type CurrentReply = Pick<
  ScopedOutboundPolicySource['route'],
  'tenantId' | 'actorId' | 'subjectVersion' | 'assignmentVersion' | 'dialogGeneration'
> &
  Pick<ScopedOutboundPolicySource, 'authorityRevision'>;

@Injectable()
class CurrentOutgoingReply {
  constructor(
    private readonly policy: OutgoingCommandPolicy,
    private readonly channels: ChannelConsentFacade,
    private readonly reads: AccessReadFacade,
  ) {}

  async load(
    scope: TransactionScope,
    proof: object,
    target: OutgoingPolicyTarget,
  ): Promise<CurrentReply> {
    const access = await this.policy.open(scope, proof);
    const loaded = await this.policy.current(scope, access, target.subjectId);
    requireCurrentReply(loaded, access.actorId, target);
    await this.channels.requireCurrent(scope, access.context, target);
    const readPlan = await this.reads.revalidate(scope, access.readPlan);
    return {
      tenantId: access.tenantId,
      actorId: access.actorId,
      subjectVersion: loaded.subject.version,
      assignmentVersion: loaded.subject.assignmentVersion,
      dialogGeneration: loaded.subject.dialogGeneration,
      authorityRevision: authorityRevision(readPlan, target),
    };
  }
}

function bind(account: ProviderAccount | null): ScopedOutboundPolicySource['binding'] {
  const native = account?.nativeBinding;
  if (!account || account.archived || !native) throw new SessionResourceUnavailableError();
  return {
    tenantId: account.tenantId,
    accountId: account.id,
    provider: account.provider,
    companyId: native.companyId,
    connectorId: native.connectorId,
    resourceRevision: account.resourceRevision,
    nativeAccountId: native.nativeAccountId,
    accountGeneration: account.accountGeneration,
    configVersion: account.configVersion,
    enabled: account.enabled,
    connected: account.nativeConnected === true,
    profile: native.profile,
    privateCredentialRef: native.credentialRef,
  };
}

@Injectable()
class CurrentOutgoingPolicySource {
  constructor(
    private readonly replies: CurrentOutgoingReply,
    private readonly routes: OutgoingCommandRepository,
    private readonly connections: ConnectionFacade,
  ) {}

  async load(
    scope: TransactionScope,
    proof: object,
    selection: OutboundPolicySelection,
  ): Promise<ScopedOutboundPolicySource> {
    const { target, validUntilMs } = selection;
    const { authorityRevision, ...reply } = await this.replies.load(scope, proof, target);
    const route = await this.routes.route(scope, target);
    if (!route) throw new SessionResourceUnavailableError();
    const binding = bind(await this.connections.findCurrent(scope, route.accountId));
    return {
      route: {
        ...reply,
        subjectId: route.subjectId,
        accountId: route.accountId,
        conversationId: route.conversationId,
        sessionId: target.expectedSessionId,
        provider: binding.provider,
        accountGeneration: binding.accountGeneration,
        direction: 'outgoing',
        chatKind: route.kind,
      },
      binding,
      authorityRevision,
      validUntilMs,
    };
  }
}

@Injectable()
class OutgoingPolicyAuthorityAdapter extends ScopedOutboundPolicyAuthority {
  private readonly admissions = new WeakMap<OutboundPolicySelection, object>();
  @Inject(PrivateDeliveryCredentials) private readonly credentials: PrivateDeliveryCredentials | null = null;

  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly sources: CurrentOutgoingPolicySource,
  ) {
    super();
  }

  private async session(selection: OutboundPolicySelection) {
    if (workspaceKind(selection.headers) === 'local_cookie') return undefined;
    const session = await this.credentials?.integration(selection.headers, false);
    if (!session) throw new SessionResourceUnavailableError();
    return session;
  }

  async withCurrent<T>(
    selection: unknown,
    signal: AbortSignal,
    project: (source: ScopedOutboundPolicySource | null) => T,
  ): Promise<T> {
    if (!(selection instanceof OutboundPolicySelection) || signal.aborted)
      throw new SessionResourceUnavailableError();
    const original = this.admissions.get(selection);
    const session = await this.session(selection);
    const proof = session?.proof ?? (await this.cookies.verify(selection.headers, signal));
    const { tenantId } = session?.binding ?? this.authentication.resolve(proof);
    const timeoutMs = selection.validUntilMs - Date.now();
    if (timeoutMs <= 0) throw new SessionResourceUnavailableError();
    this.admissions.set(selection, original ?? proof);
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'outbound-policy:read',
        locks: locks(tenantId, selection.target),
        signal,
        timeoutMs,
      },
      async (scope) => {
        const source = await this.sources.load(scope, proof, selection);
        if (session) {
          await session.revalidate(scope);
          if (original !== undefined && this.credentials)
            await this.credentials.cabinet.requireSession(scope, original);
        } else if (original !== undefined) await this.authentication.revalidate(scope, original);
        return project(source);
      },
    );
  }
}

export const outgoingCommandProviders = [
  OutgoingCommandUseCase,
  ReadOutgoingPolicyUseCase,
  scopedOutboundPolicyProvider,
  CurrentOutgoingReply,
  CurrentOutgoingPolicySource,
  { provide: ScopedOutboundPolicyAuthority, useClass: OutgoingPolicyAuthorityAdapter },
];

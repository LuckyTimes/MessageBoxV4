import { callAuthorityStamp } from './account-bound-calls.js';
import { resolveCallChannel } from './call-iframe-authority.js';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, notInArray, sql } from 'drizzle-orm';
import {
  AccessFacade,
  AccessReadFacade,
  type SessionResourceAuthorityFacade,
  type SendEligibilityFacade,
} from '#modules/access';
import type { ChannelConsentFacade, MessageResourceReferencesFacade } from '#modules/messaging';
import { ConnectionFacade } from '#modules/connections';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CallAuthority,
  currentSelection,
  isViewQuery,
  callReader,
  CallStore,
  CallMediaReadiness,
  CallClock,
  type CallAuthorityRequest,
  type CallListContext,
  type CurrentCallAuthority,
  type CallCommandReceipt,
} from '../application/call-control-ports.js';
import {
  CallDeniedError,
  sameCallOwner,
  type CallOwner,
  type CallRecord,
} from '../domain/call-control.js';
import { CallMediaStore } from '../application/call-media.js';
import { sameCallMediaBinding, bindCallMedia } from '../domain/call-media.js';
import { ManagedCallMediaTransport } from './managed-call-media-transport.js';
import { liveCalls, callCommands } from './persistence/call-control.table.js';

type Selection = ReturnType<typeof currentSelection>;

type CallDialogAccess = Readonly<{
  channels: ChannelConsentFacade;
  references: MessageResourceReferencesFacade;
  sessions: SessionResourceAuthorityFacade;
  eligibility: SendEligibilityFacade;
}>;

@Injectable()
export class CurrentCallAuthorityAdapter extends CallAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly dialogs: CallDialogAccess,
    private readonly connections: ConnectionFacade,
  ) {
    super();
  }
  async require(
    scope: TransactionScope,
    proof: unknown,
    request: CallAuthorityRequest,
  ): Promise<CurrentCallAuthority> {
    const { command, loginSessionHash, authKind = 'local_cookie', purpose } = request;
    const { context, plan } = await this.readPlan(scope, proof, authKind);
    const selection = currentSelection(command);
    const account = await this.connections.findCurrent(scope, command.account_id);
    if (!account || account.archived || !account.enabled) throw new CallDeniedError();
    const nativeDisconnected = account.nativeConnected !== true;
    let reader;
    if (nativeDisconnected) {
      if (purpose !== 'query' || account.provider !== 'max') throw new CallDeniedError();
      const dialog = await this.currentDialog(scope, plan, selection);
      if (!dialog.responsible) throw new CallDeniedError();
    } else if (isViewQuery(request)) {
      const dialog = await this.currentDialog(scope, plan, selection);
      reader = await callReader(scope, context, this.dialogs, { selection, ...dialog });
    }
    const { current, callPeer, confirmBound } = await resolveCallChannel(scope, request, {
      context,
      plan,
      channels: this.dialogs.channels,
      reads: this.reads,
      nativeDisconnected,
      reader,
    });
    return Object.freeze({
      provider: account.provider,
      readPlan: plan,
      nativeDisconnected,
      reader,
      confirmBound,
      callPeer,
      owner: Object.freeze({
        tenantId: current.tenantId,
        actorId: current.actorUserId,
        authKind,
        loginSessionHash,
        clientInstanceId: command.client_instance_id,
        authorityStamp: callAuthorityStamp(current, account.configVersion),
        sessionId: command.session_id,
        assignmentVersion: command.expected_assignment_version,
        dialogGeneration: command.dialog_generation,
        accountGeneration: account.accountGeneration,
      }),
    });
  }

  private async readPlan(scope: TransactionScope, proof: unknown, authKind: CallOwner['authKind']) {
    const context = await this.access.resolveCurrentContext(scope, { kind: authKind, proof });
    const plan = await this.reads.create(scope, context);
    await this.reads.revalidate(scope, plan);
    return { context, plan };
  }
  private async currentDialog(scope: TransactionScope, plan: object, selection: Selection) {
    const reference = await this.dialogs.references.load(scope, plan, {
      subjectId: selection.subjectId,
      messageId: null,
      expectedGeneration: selection.expectedGeneration,
    });
    const current = await this.dialogs.references.revalidate(scope, reference);
    const resource = this.dialogs.sessions.currentSendResource(scope, current.sessionResource);
    if (
      current.activeSessionId !== selection.expectedSessionId ||
      current.assignmentVersion !== selection.expectedAssignmentVersion ||
      !resource.conversationAccountIds.includes(selection.accountId)
    )
      throw new CallDeniedError();
    return { reference, responsible: current.activeOwnerUserId === current.actorUserId };
  }
}
@Injectable()
export class PostgresCallStore extends CallStore {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  private connection(scope: TransactionScope) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
  private accountLock(scope: TransactionScope, id: string): void {
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode: 'exclusive',
    });
  }
  async find(scope: TransactionScope, id: string): Promise<CallRecord | null> {
    const rows = await this.connection(scope)
      .select({ record: liveCalls.record })
      .from(liveCalls)
      .where(and(eq(liveCalls.tenantId, scope.tenantId), eq(liveCalls.id, id)))
      .limit(1);
    return rows[0]?.record ?? null;
  }
  async busy(scope: TransactionScope, accountId: string): Promise<boolean> {
    this.accountLock(scope, accountId);
    const rows = await this.connection(scope)
      .select({ id: liveCalls.id })
      .from(liveCalls)
      .where(
        and(
          eq(liveCalls.tenantId, scope.tenantId),
          eq(liveCalls.accountId, accountId),
          notInArray(liveCalls.state, ['ended', 'failed']),
        ),
      )
      .limit(1);
    return rows.length !== 0;
  }
  async save(scope: TransactionScope, record: CallRecord): Promise<void> {
    if (record.tenantId !== scope.tenantId) throw new CallDeniedError();
    this.accountLock(scope, record.accountId);
    await this.connection(scope)
      .insert(liveCalls)
      .values({
        id: record.id,
        tenantId: scope.tenantId,
        accountId: record.accountId,
        subjectId: record.subjectId,
        revision: record.revision,
        state: record.state,
        record,
      })
      .onConflictDoUpdate({
        target: [liveCalls.tenantId, liveCalls.id],
        set: { revision: record.revision, state: record.state, record, updatedAt: new Date() },
      });
  }
  async receipt(
    scope: TransactionScope,
    actorId: string,
    key: string,
  ): Promise<CallCommandReceipt | null> {
    const rows = await this.connection(scope)
      .select({
        fingerprint: callCommands.fingerprint,
        callId: callCommands.callId,
      })
      .from(callCommands)
      .where(
        and(
          eq(callCommands.tenantId, scope.tenantId),
          eq(callCommands.actorId, actorId),
          eq(callCommands.key, key),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }
  async accept(
    scope: TransactionScope,
    input: Readonly<{
      actorId: string;
      key: string;
      fingerprint: string;
      callId: string;
    }>,
  ): Promise<void> {
    this.transactions.assertActive(scope, {
      rank: 50,
      namespace: 'calls-command',
      tenantId: scope.tenantId,
      resourceId: input.actorId + ':' + input.key,
      mode: 'exclusive',
    });
    await this.connection(scope)
      .insert(callCommands)
      .values({ ...input, tenantId: scope.tenantId });
  }
  async list(scope: TransactionScope, context: CallListContext): Promise<readonly CallRecord[]> {
    const { account_id: accountId, include_call_views: views } = context;
    this.accountLock(scope, accountId);
    const rows = await this.connection(scope)
      .select({ record: liveCalls.record })
      .from(liveCalls)
      .where(
        and(
          eq(liveCalls.tenantId, scope.tenantId),
          eq(liveCalls.accountId, accountId),
          views ? eq(liveCalls.subjectId, context.subject_id) : undefined,
          views
            ? sql`${liveCalls.record}->>'conversationId' = ${context.conversation_id}`
            : undefined,
        ),
      )
      .orderBy(views ? desc(liveCalls.createdAt) : liveCalls.createdAt, liveCalls.id)
      .limit(100);
    return rows.map((row) => row.record);
  }
}
@Injectable()
export class CurrentCallMediaReadiness extends CallMediaReadiness {
  constructor(
    private readonly store: CallMediaStore,
    private readonly transport: ManagedCallMediaTransport,
    @Inject(CallClock) private readonly clock: CallClock,
  ) {
    super();
  }

  async require(record: CallRecord, owner: CallOwner, scope: TransactionScope): Promise<boolean> {
    if (!sameCallOwner(record.owner, owner) || record.leaseUntil <= this.clock.now()) return false;
    const call = {
      tenantId: record.tenantId,
      accountId: record.accountId,
      subjectId: record.subjectId,
      conversationId: record.conversationId,
      callId: record.id,
    };
    const active = this.transport.readyLease(call);
    if (active === null) return false;
    const state = await this.store.find(scope, active.target);
    return (
      state?.kind === 'lease' &&
      state.leaseId === active.leaseId &&
      state.expiresAt === active.expiresAt &&
      sameCallMediaBinding(state.binding, bindCallMedia(record, state.binding.origin)) &&
      this.transport.readyLease(call)?.leaseId === active.leaseId
    );
  }
}
@Injectable()
export class SystemCallClock extends CallClock {
  now(): number {
    return Date.now();
  }
}

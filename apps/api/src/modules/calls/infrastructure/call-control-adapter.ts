import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, notInArray } from 'drizzle-orm';
import { AccessFacade, AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { ChannelConsentFacade } from '#modules/messaging';
import { ConnectionFacade } from '#modules/connections';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CallAuthority,
  CallStore,
  CallProvider,
  CallMediaReadiness,
  CallClock,
  type CallCommand,
  type CurrentCallAuthority,
  type CallCommandReceipt,
} from '../application/call-control-ports.js';
import {
  CallDeniedError,
  CallUnavailableError,
  sameCallOwner,
  type CallOwner,
  type CallRecord,
} from '../domain/call-control.js';
import { CallMediaStore } from '../application/call-media.js';
import { sameCallMediaBinding, bindCallMedia } from '../domain/call-media.js';
import { ManagedCallMediaTransport } from './managed-call-media-transport.js';
import { liveCalls, callCommands } from './persistence/call-control.table.js';

@Injectable()
export class CurrentCallAuthorityAdapter extends CallAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly channels: ChannelConsentFacade,
    private readonly connections: ConnectionFacade,
  ) {
    super();
  }
  async require(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      command: CallCommand;
      loginSessionHash: string;
    }>,
  ): Promise<CurrentCallAuthority> {
    const command = input.command;
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const plan = await this.reads.create(scope, context);
    const checked = await this.reads.revalidate(scope, plan);
    await this.channels.requireCurrent(scope, context, {
      subjectId: command.subject_id,
      conversationId: command.conversation_id,
      accountId: command.account_id,
      expectedSessionId: command.session_id,
      expectedAssignmentVersion: command.expected_assignment_version,
      expectedGeneration: command.dialog_generation,
      ...(command.consent_id === undefined ? {} : { consentId: command.consent_id }),
      ...(command.consent_version === undefined ? {} : { consentVersion: command.consent_version }),
    });
    const account = await this.connections.findCurrent(scope, command.account_id);
    if (!account || account.archived || !account.enabled || account.nativeConnected !== true)
      throw new CallDeniedError();
    const current = await this.reads.revalidate(scope, plan);
    const authorityStamp = stamp(current, account.configVersion);
    return Object.freeze({
      provider: account.provider,
      owner: Object.freeze({
        tenantId: checked.tenantId,
        actorId: checked.actorUserId,
        authKind: 'local_cookie',
        loginSessionHash: input.loginSessionHash,
        clientInstanceId: command.client_instance_id,
        authorityStamp,
        sessionId: command.session_id,
        assignmentVersion: command.expected_assignment_version,
        dialogGeneration: command.dialog_generation,
        accountGeneration: account.accountGeneration,
      }),
    });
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
  async list(scope: TransactionScope, accountId: string): Promise<readonly CallRecord[]> {
    this.accountLock(scope, accountId);
    const rows = await this.connection(scope)
      .select({ record: liveCalls.record })
      .from(liveCalls)
      .where(and(eq(liveCalls.tenantId, scope.tenantId), eq(liveCalls.accountId, accountId)))
      .orderBy(liveCalls.createdAt, liveCalls.id)
      .limit(100);
    return rows.map((row) => row.record);
  }
}
/** Native call dispatch must be supplied by the Connections owner; absence cannot mean support. */
@Injectable()
export class UnboundCallProvider extends CallProvider {
  observe(): never {
    throw new CallUnavailableError();
  }
  control(): never {
    throw new CallUnavailableError();
  }
  reconcile(): never {
    throw new CallUnavailableError();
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

function stamp(current: CheckedAccessReadPlan, accountConfig: number): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        lifecycle: current.lifecycleRevision,
        membership: String(current.membershipRevision),
        credential: String(current.credentialRevision),
        auth: String(current.authRevision),
        access: current.accessRevision,
        config: current.configVersion,
        account: accountConfig,
      }),
    )
    .digest('hex');
}

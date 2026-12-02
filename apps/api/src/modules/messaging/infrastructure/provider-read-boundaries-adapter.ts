import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { MessageBoxContactIdentity } from '@app/contracts';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderReadBoundaryAuthority } from '../application/provider-read-boundary-authority.js';
import {
  ProviderBoundaryRepository,
  ProviderBoundaryPlanChangedError,
  type ProviderBoundaryCommand,
  type ProviderBoundaryRoute,
  type ProviderBoundaryResult,
} from '../application/provider-read-boundaries.js';
import { SessionConflictError } from '../domain/dialog-sessions.js';
import { isTelegramReadPeer, MessageReadUnavailableError } from '../domain/message-reads.js';
import type { ProviderReadBoundary } from '../domain/provider-receipts.js';
import { conversations } from './persistence/conversations.table.js';
import {
  providerReadBoundaries,
  providerReadBoundaryCommands,
} from './persistence/provider-read-boundaries.table.js';

function commandDigest(
  tenantId: string,
  actorId: string,
  input: Readonly<{ command: ProviderBoundaryCommand; route: ProviderBoundaryRoute }>,
): string {
  const c = input.command;
  return createHash('sha256')
    .update(
      JSON.stringify([
        'provider-boundary-command-v1',
        tenantId,
        actorId,
        c.subjectId,
        c.conversationId,
        input.route.accountId,
        input.route.peerId,
        c.commandId,
        c.operation,
        c.expectedSubjectVersion,
        c.expectedDialogGeneration,
        c.expectedAccountGeneration,
        c.expectedEpoch,
      ]),
    )
    .digest('hex');
}
@Injectable()
export class PostgresProviderBoundaries extends ProviderBoundaryRepository {
  constructor(
    private readonly authority: ProviderReadBoundaryAuthority,
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async discover(
    scope: TransactionScope,
    permission: unknown,
    command: ProviderBoundaryCommand,
  ): Promise<ProviderBoundaryRoute> {
    const checked = await this.authority.revalidate(scope, permission);
    if (checked.resource.subjectId !== command.subjectId) throw new MessageReadUnavailableError();
    const rows = await this.connection(scope, command.subjectId)
      .select({
        accountId: conversations.accountId,
        identity: conversations.identity,
        kind: conversations.kind,
      })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.id, command.conversationId),
          eq(conversations.subjectId, command.subjectId),
        ),
      )
      .limit(1);
    const row = rows[0];
    if (row?.kind !== 'direct') throw new MessageReadUnavailableError();
    const identity = MessageBoxContactIdentity.safeParse(row.identity);
    if (
      !identity.success ||
      identity.data.messenger !== 'telegram' ||
      !isTelegramReadPeer(identity.data.external_peer_id) ||
      !checked.resource.conversationAccountIds.includes(row.accountId)
    )
      throw new MessageReadUnavailableError();
    await this.authority.revalidate(scope, permission);
    return Object.freeze({ accountId: row.accountId, peerId: identity.data.external_peer_id });
  }
  async apply(
    scope: TransactionScope,
    permission: unknown,
    input: Readonly<{ command: ProviderBoundaryCommand; route: ProviderBoundaryRoute }>,
  ): Promise<ProviderBoundaryResult> {
    const route = await this.discover(scope, permission, input.command);
    if (route.accountId !== input.route.accountId || route.peerId !== input.route.peerId)
      throw new ProviderBoundaryPlanChangedError();
    this.assertPeer(scope, route);
    const checked = await this.authority.revalidate(scope, permission);
    if (checked.account?.id !== route.accountId) throw new MessageReadUnavailableError();
    const digest = commandDigest(scope.tenantId, checked.actorId, input);
    const current = await this.current(scope, input);
    const prior = await this.prior(scope, input);
    if (prior) {
      if (prior.commandDigest !== digest || prior.actorId !== checked.actorId)
        throw new SessionConflictError('IDEMPOTENCY_CONFLICT');
      if (prior.appliedEpoch > current.epoch) throw new DatabaseUnavailableError();
      await this.authority.revalidate(scope, permission);
      return Object.freeze({
        commandId: input.command.commandId,
        replayed: true,
        applied: Object.freeze({ epoch: prior.appliedEpoch, blocked: prior.appliedBlocked }),
        current,
      });
    }
    this.requireNewCommand(input.command, checked, current);
    const next = { epoch: current.epoch + 1, blocked: input.command.operation === 'block' };
    await this.write(scope, input, { current, next, digest, actorId: checked.actorId });
    await this.authority.revalidate(scope, permission);
    return Object.freeze({
      commandId: input.command.commandId,
      replayed: false,
      applied: Object.freeze(next),
      current: Object.freeze(next),
    });
  }
  private requireNewCommand(
    command: ProviderBoundaryCommand,
    checked: Awaited<ReturnType<ProviderReadBoundaryAuthority['revalidate']>>,
    current: ProviderReadBoundary,
  ): void {
    if (checked.resource.subjectVersion !== command.expectedSubjectVersion)
      throw new SessionConflictError('VERSION_CONFLICT');
    if (checked.resource.dialogGeneration !== command.expectedDialogGeneration)
      throw new SessionConflictError('GENERATION_CONFLICT');
    if (
      checked.account?.accountGeneration !== command.expectedAccountGeneration ||
      current.epoch !== command.expectedEpoch
    )
      throw new SessionConflictError('VERSION_CONFLICT');
    this.requireRouteState(command, checked);
    if (current.epoch === Number.MAX_SAFE_INTEGER)
      throw new SessionConflictError('VERSION_EXHAUSTED');
  }
  private requireRouteState(
    command: ProviderBoundaryCommand,
    checked: Awaited<ReturnType<ProviderReadBoundaryAuthority['revalidate']>>,
  ): void {
    if (checked.resource.isArchived !== (command.operation === 'block'))
      throw new MessageReadUnavailableError();
    if (command.operation === 'reopen' && (!checked.account?.enabled || checked.account.archived))
      throw new MessageReadUnavailableError();
  }
  private async current(
    scope: TransactionScope,
    input: Readonly<{ command: ProviderBoundaryCommand; route: ProviderBoundaryRoute }>,
  ): Promise<ProviderReadBoundary> {
    const rows = await this.connection(scope, input.command.subjectId)
      .select({ epoch: providerReadBoundaries.epoch, blocked: providerReadBoundaries.blocked })
      .from(providerReadBoundaries)
      .where(
        and(
          eq(providerReadBoundaries.tenantId, scope.tenantId),
          eq(providerReadBoundaries.accountId, input.route.accountId),
          eq(providerReadBoundaries.externalConversationId, input.route.peerId),
        ),
      )
      .limit(1);
    return Object.freeze(rows[0] ?? { epoch: 0, blocked: false });
  }
  private async prior(
    scope: TransactionScope,
    input: Readonly<{ command: ProviderBoundaryCommand; route: ProviderBoundaryRoute }>,
  ): Promise<typeof providerReadBoundaryCommands.$inferSelect | null> {
    const rows = await this.connection(scope, input.command.subjectId)
      .select()
      .from(providerReadBoundaryCommands)
      .where(
        and(
          eq(providerReadBoundaryCommands.tenantId, scope.tenantId),
          eq(providerReadBoundaryCommands.accountId, input.route.accountId),
          eq(providerReadBoundaryCommands.externalConversationId, input.route.peerId),
          eq(providerReadBoundaryCommands.commandId, input.command.commandId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }
  private async write(
    scope: TransactionScope,
    input: Readonly<{ command: ProviderBoundaryCommand; route: ProviderBoundaryRoute }>,
    change: Readonly<{
      current: ProviderReadBoundary;
      next: ProviderReadBoundary;
      digest: string;
      actorId: string;
    }>,
  ): Promise<void> {
    const db = this.connection(scope, input.command.subjectId);
    const peer = {
      tenantId: scope.tenantId,
      accountId: input.route.accountId,
      externalConversationId: input.route.peerId,
    };
    const rows =
      change.current.epoch === 0
        ? await db
            .insert(providerReadBoundaries)
            .values({ id: randomUUID(), ...peer, ...change.next })
            .onConflictDoNothing()
            .returning({ id: providerReadBoundaries.id })
        : await db
            .update(providerReadBoundaries)
            .set({ ...change.next, updatedAt: new Date().toISOString() })
            .where(
              and(
                eq(providerReadBoundaries.tenantId, peer.tenantId),
                eq(providerReadBoundaries.accountId, peer.accountId),
                eq(providerReadBoundaries.externalConversationId, peer.externalConversationId),
                eq(providerReadBoundaries.epoch, change.current.epoch),
                eq(providerReadBoundaries.blocked, change.current.blocked),
              ),
            )
            .returning({ id: providerReadBoundaries.id });
    if (rows.length !== 1) throw new DatabaseUnavailableError();
    await db.insert(providerReadBoundaryCommands).values({
      id: randomUUID(),
      ...peer,
      commandId: input.command.commandId,
      actorId: change.actorId,
      commandDigest: change.digest,
      operation: input.command.operation,
      appliedEpoch: change.next.epoch,
      appliedBlocked: change.next.blocked,
    });
  }
  private assertPeer(scope: TransactionScope, route: ProviderBoundaryRoute): void {
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: route.accountId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-provider-read-peer',
      tenantId: scope.tenantId,
      resourceId: JSON.stringify([route.accountId, route.peerId]),
      mode: 'exclusive',
    });
  }
  private connection(scope: TransactionScope, subjectId: string): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}

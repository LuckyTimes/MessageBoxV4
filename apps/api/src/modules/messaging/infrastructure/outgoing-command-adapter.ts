import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { AccessReadFacade } from '#modules/access';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { DialogSessionRepository } from '../application/dialog-session.repository.js';
import {
  OutgoingCommandRepository,
  type AcceptedOutgoingIntent,
  type CurrentOutgoingOutcome,
  type OutgoingOutcomeQuery,
  type OutgoingRoute,
} from '../application/outgoing-command.repository.js';
import { conversations } from './persistence/conversations.table.js';
import { messages } from './persistence/messages.table.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';
import { outgoingOutbox, sendAttempts } from './persistence/outgoing-command.table.js';
import { outgoingOutcomeStatement, restoreOutgoingOutcome } from './outgoing-outcome-query.js';

type RouteSelection = Pick<OutgoingRoute, 'subjectId' | 'accountId' | 'conversationId'>;
function requireOriginalContext(input: AcceptedOutgoingIntent): void {
  if (
    input.originalSessionReference.tenantId !== input.identity.tenantId ||
    input.originalSessionReference.userId !== input.identity.actorUserId
  )
    throw new DatabaseUnavailableError();
}
function requireCoherentIntent(scope: TransactionScope, input: AcceptedOutgoingIntent): void {
  requireOriginalContext(input);
  const { command, context, identity, result } = input;
  if (
    identity.tenantId !== scope.tenantId ||
    identity.clientKey !== command.idempotencyKey ||
    result.subjectId !== command.subjectId ||
    result.subjectVersion !== context.subjectVersion ||
    context.sessionId !== command.sessionId ||
    context.subjectVersion !== command.expectedVersion ||
    context.assignmentVersion !== command.expectedAssignmentVersion ||
    context.dialogGeneration !== command.dialogGeneration
  )
    throw new DatabaseUnavailableError();
}
function messageValues(input: AcceptedOutgoingIntent): typeof messages.$inferInsert {
  return {
    id: input.result.messageId,
    tenantId: input.identity.tenantId,
    subjectId: input.command.subjectId,
    conversationId: input.command.conversationId,
    accountId: input.command.accountId,
    sessionId: input.context.sessionId,
    historyGroupId: input.context.groupId,
    direction: 'outbound',
    source: 'local',
    author: {
      kind: 'user',
      user_id: input.identity.actorUserId,
      display_name: input.context.actorDisplayName,
    },
    text: input.command.text,
    attachmentIds: [],
    status: 'queued',
  };
}
function outboxValues(input: AcceptedOutgoingIntent): typeof outgoingOutbox.$inferInsert {
  const { context, command, identity, result } = input;
  return {
    id: input.outboxId,
    tenantId: identity.tenantId,
    intentId: result.intentId,
    messageId: result.messageId,
    currentAttemptId: result.initialAttemptId,
    subjectId: command.subjectId,
    accountId: command.accountId,
    conversationId: command.conversationId,
    actorUserId: identity.actorUserId,
    originalSessionReference: JSON.stringify(input.originalSessionReference),
    originalCommandKey: identity.clientKey,
    sessionId: context.sessionId,
    originalGroupId: context.groupId,
    subjectVersion: context.subjectVersion,
    assignmentVersion: context.assignmentVersion,
    dialogGeneration: context.dialogGeneration,
    accountGeneration: context.accountGeneration,
    accountConfigVersion: context.accountConfigVersion,
    consentId: context.consentId,
    consentVersion: context.consentVersion,
    consentAuthorityStamp: context.consentAuthorityStamp,
  };
}
@Injectable()
export class PostgresOutgoingCommands extends OutgoingCommandRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly reads: AccessReadFacade,
    private readonly commands: DialogSessionRepository,
  ) {
    super();
  }
  override async attachmentAccounts(
    scope: TransactionScope,
    command: import('../domain/outgoing-command.js').OutgoingCommand,
  ): Promise<readonly string[]> {
    const rows = await this.connection(scope, command)
      .selectDistinct({ id: conversations.accountId })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.subjectId, command.subjectId),
        ),
      );
    return Object.freeze([...new Set([command.accountId, ...rows.map((row) => row.id)])].sort());
  }
  override async requireAttachmentBindings(
    scope: TransactionScope,
    input: Readonly<{
      command: import('../domain/outgoing-command.js').OutgoingCommand;
      messageId: string;
      attachmentIds: readonly string[];
    }>,
  ): Promise<void> {
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: input.messageId,
      mode: 'exclusive',
    });
    const [row] = await this.connection(scope, input.command)
      .select({ ids: messages.attachmentIds })
      .from(messages)
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.subjectId, input.command.subjectId),
          eq(messages.id, input.messageId),
          eq(messages.accountId, input.command.accountId),
          eq(messages.conversationId, input.command.conversationId),
        ),
      );
    if (!row || JSON.stringify(row.ids) !== JSON.stringify(input.attachmentIds))
      throw new DatabaseUnavailableError();
  }
  async route(scope: TransactionScope, input: RouteSelection): Promise<OutgoingRoute | null> {
    const database = this.connection(scope, input);
    try {
      const [row] = await database
        .select({
          subjectId: conversations.subjectId,
          accountId: conversations.accountId,
          conversationId: conversations.id,
          kind: conversations.kind,
        })
        .from(conversations)
        .where(
          and(
            eq(conversations.tenantId, scope.tenantId),
            eq(conversations.subjectId, input.subjectId),
            eq(conversations.accountId, input.accountId),
            eq(conversations.id, input.conversationId),
          ),
        )
        .limit(1);
      this.connection(scope, input);
      return row ? Object.freeze(row) : null;
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  async insert(scope: TransactionScope, input: AcceptedOutgoingIntent): Promise<void> {
    requireCoherentIntent(scope, input);
    const binding = this.transactions.assertActive(scope, {
      rank: 50,
      namespace: 'messaging-command',
      tenantId: scope.tenantId,
      resourceId: input.identity.actorUserId + ':' + input.identity.clientKey,
      mode: 'exclusive',
    });
    if (binding.actorId !== input.identity.actorUserId) throw new DatabaseUnavailableError();
    const database = this.connection(scope, input.command);
    try {
      await database.insert(messages).values(messageValues(input));
      await database.insert(sendAttempts).values({
        id: input.result.initialAttemptId,
        tenantId: scope.tenantId,
        messageId: input.result.messageId,
        providerKey: input.result.messageId,
        status: 'queued',
      });
      await database.insert(outgoingOutbox).values(outboxValues(input));
      await this.commands.insert(scope, {
        ...input.identity,
        operation: 'send',
        requestHash: input.requestHash,
        subjectId: input.command.subjectId,
        resultId: input.result.messageId,
        result: input.result,
      });
      await this.publish(database, input);
      this.connection(scope, input.command);
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  async outcome(
    scope: TransactionScope,
    plan: unknown,
    query: OutgoingOutcomeQuery,
  ): Promise<CurrentOutgoingOutcome | null> {
    const selected = { subjectId: query.origin.subjectId, accountId: query.accountId };
    const database = this.connection(scope, selected);
    const current = await this.reads.revalidate(scope, plan);
    try {
      const rows = await database.execute(outgoingOutcomeStatement(current, query));
      await this.reads.revalidate(scope, plan);
      this.connection(scope, selected);
      return restoreOutgoingOutcome(rows.rows);
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private async publish(
    database: DatabaseConnection,
    input: AcceptedOutgoingIntent,
  ): Promise<void> {
    await database.insert(messagingChangeIntents).values({
      id: input.changeIntentId,
      tenantId: input.identity.tenantId,
      subjectId: input.command.subjectId,
      subjectVersion: input.context.subjectVersion,
      dialogGeneration: input.context.dialogGeneration,
      reason: 'message:queued',
    });
  }
  private connection(
    scope: TransactionScope,
    selected: Readonly<{ subjectId: string; accountId: string }>,
  ): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: selected.accountId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: selected.subjectId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { MessageBoxUuid } from '@app/contracts';
import { z } from 'zod';
import { AttachmentReferenceFacade, type RecordedAttachmentMessage } from '#modules/media';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  MessageAttachmentReferencesFacade,
  type RecordMessageAttachmentReferences,
  type RecordedMessageAttachmentReferences,
} from '../application/message-attachment-references.facade.js';
import { messages } from './persistence/messages.table.js';
import { subjects } from './persistence/subjects.table.js';
import { conversations } from './persistence/conversations.table.js';

const targetSchema = z.strictObject({ subjectId: MessageBoxUuid, messageId: MessageBoxUuid });
class MessageAttachmentUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('The message is unavailable.');
  }
}
class MessageAttachmentConflictError extends DomainError {
  readonly code = 'ASSIGNMENT_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Message attachment references are already recorded.');
  }
}
class InvalidMessageAttachmentInputError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid message attachment target.');
  }
}
@Injectable()
export class PostgresMessageAttachmentReferences extends MessageAttachmentReferencesFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly media: AttachmentReferenceFacade,
  ) {
    super();
  }

  async record(
    scope: TransactionScope,
    input: RecordMessageAttachmentReferences,
  ): Promise<RecordedMessageAttachmentReferences> {
    const parsed = targetSchema.safeParse({
      subjectId: input.subjectId,
      messageId: input.messageId,
    });
    if (!parsed.success) throw new InvalidMessageAttachmentInputError();
    const target = Object.freeze({
      subjectId: parsed.data.subjectId.toLowerCase(),
      messageId: parsed.data.messageId.toLowerCase(),
    });
    const kinds = Object.freeze([...input.kinds]);
    const db = this.connection(scope, target);
    try {
      const message = await this.message(scope, target);
      const receipt = await this.media.stage(scope, { message, kinds });
      const ids = await this.media.consume(scope, receipt, message);
      this.connection(scope, target);
      const changed = await db
        .update(messages)
        .set({
          attachmentIds: [...ids],
          attachmentBindingProof: {
            attachmentIds: ids,
            subjectId: message.subjectId,
            dialogGeneration: message.dialogGeneration,
          },
        })
        .where(
          and(
            eq(messages.tenantId, scope.tenantId),
            eq(messages.subjectId, message.subjectId),
            eq(messages.id, message.messageId),
            sql`cardinality(${messages.attachmentIds}) = 0`,
            sql`${messages.attachmentBindingProof} is null`,
          ),
        )
        .returning({ id: messages.id });
      this.connection(scope, target);
      if (changed.length !== 1) throw new MessageAttachmentConflictError();
      return Object.freeze({ messageId: message.messageId, attachmentIds: ids });
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }

  private async message(
    scope: TransactionScope,
    target: Readonly<{ subjectId: string; messageId: string }>,
  ): Promise<RecordedAttachmentMessage> {
    const rows = await this.connection(scope, target)
      .select({
        tenantId: messages.tenantId,
        subjectId: messages.subjectId,
        messageId: messages.id,
        conversationId: messages.conversationId,
        accountId: messages.accountId,
        dialogGeneration: subjects.dialogGeneration,
        attachmentIds: messages.attachmentIds,
      })
      .from(messages)
      .innerJoin(
        subjects,
        and(eq(subjects.tenantId, messages.tenantId), eq(subjects.id, messages.subjectId)),
      )
      .innerJoin(
        conversations,
        and(
          eq(conversations.tenantId, messages.tenantId),
          eq(conversations.subjectId, messages.subjectId),
          eq(conversations.id, messages.conversationId),
          eq(conversations.accountId, messages.accountId),
        ),
      )
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.subjectId, target.subjectId),
          eq(messages.id, target.messageId),
        ),
      )
      .limit(1);
    this.connection(scope, target);
    const row = rows[0];
    if (!row) throw new MessageAttachmentUnavailableError();
    if (row.attachmentIds.length !== 0) throw new MessageAttachmentConflictError();
    return Object.freeze({
      tenantId: row.tenantId,
      subjectId: row.subjectId,
      messageId: row.messageId,
      conversationId: row.conversationId,
      accountId: row.accountId,
      dialogGeneration: row.dialogGeneration,
    });
  }

  private connection(
    scope: TransactionScope,
    target: Readonly<{ subjectId: string; messageId: string }>,
  ) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: target.subjectId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: target.messageId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}

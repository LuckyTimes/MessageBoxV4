import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { MessageBoxUuid } from '@app/contracts';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  attachmentKinds,
  AttachmentReceiptDeniedError,
  InvalidAttachmentDescriptorError,
} from '../domain/attachment-descriptors.js';
import {
  AttachmentReferenceFacade,
  type RecordedAttachmentMessage,
  type StageAttachmentReferences,
  type AttachmentBindingRelocation,
} from '../application/attachment-reference.facade.js';
import { attachments } from './persistence/attachments.table.js';

import { captureBinding, relocateAttachmentBindings } from './attachment-binding-relocation.js';

const messageSchema = z.strictObject({
  tenantId: MessageBoxUuid,
  subjectId: MessageBoxUuid,
  messageId: MessageBoxUuid,
  conversationId: MessageBoxUuid,
  accountId: MessageBoxUuid,
  dialogGeneration: z.int().nonnegative(),
});
const kindList = z.array(z.enum(attachmentKinds)).min(1);
const ownerBatchSize = 100;
interface StagedReferences {
  readonly scope: TransactionScope;
  readonly message: RecordedAttachmentMessage;
  readonly ids: readonly string[];
}
function captureMessage(input: RecordedAttachmentMessage): RecordedAttachmentMessage {
  const result = messageSchema.safeParse(input);
  if (!result.success) throw new InvalidAttachmentDescriptorError();
  return Object.freeze(result.data);
}
function messageKey(message: RecordedAttachmentMessage): string {
  return JSON.stringify([
    message.tenantId,
    message.subjectId,
    message.messageId,
    message.conversationId,
    message.accountId,
    message.dialogGeneration,
  ]);
}
function dependencyFailure(error: unknown): never {
  if (error instanceof DomainError) throw error;
  throw new DatabaseUnavailableError();
}

@Injectable()
export class PostgresAttachmentReferences extends AttachmentReferenceFacade {
  private readonly staged = new WeakMap<object, StagedReferences>();
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async relocateBinding(
    scope: TransactionScope,
    input: AttachmentBindingRelocation,
  ): Promise<void> {
    const captured = captureBinding(input);
    this.bindingConnection(scope, captured);
    try {
      await relocateAttachmentBindings(
        () => this.bindingConnection(scope, captured),
        scope.tenantId,
        captured,
      );
      this.bindingConnection(scope, captured);
    } catch (error: unknown) {
      dependencyFailure(error);
    }
  }

  async stage(scope: TransactionScope, input: StageAttachmentReferences): Promise<object> {
    const message = captureMessage(input.message);
    const parsed = kindList.safeParse(input.kinds);
    if (!parsed.success) throw new InvalidAttachmentDescriptorError();
    const kinds = Object.freeze([...parsed.data]);
    const db = this.connection(scope, message);
    const ids: string[] = [];
    try {
      for (let offset = 0; offset < kinds.length; offset += ownerBatchSize) {
        const rows = kinds.slice(offset, offset + ownerBatchSize).map((kind) => ({
          id: randomUUID(),
          ...message,
          historySubjectId: message.subjectId,
          historyGeneration: message.dialogGeneration,
          kind,
        }));
        const stored = await db.insert(attachments).values(rows).returning({ id: attachments.id });
        this.connection(scope, message);
        if (stored.length !== rows.length) throw new DatabaseUnavailableError();
        ids.push(...stored.map((row) => row.id));
      }
      const receipt = Object.freeze({});
      this.staged.set(
        receipt,
        Object.freeze({
          scope,
          message,
          ids: Object.freeze(ids),
        }),
      );
      return receipt;
    } catch (error: unknown) {
      dependencyFailure(error);
    }
  }

  async consume(
    scope: TransactionScope,
    receipt: unknown,
    input: RecordedAttachmentMessage,
  ): Promise<readonly string[]> {
    const message = captureMessage(input);
    this.connection(scope, message);
    if (typeof receipt !== 'object' || receipt === null) throw new AttachmentReceiptDeniedError();
    const staged = this.staged.get(receipt);
    if (staged?.scope !== scope || messageKey(staged.message) !== messageKey(message))
      throw new AttachmentReceiptDeniedError();
    try {
      const storedIds = await this.recordedIds(scope, staged);
      if (storedIds.size !== staged.ids.length || staged.ids.some((id) => !storedIds.has(id)))
        throw new AttachmentReceiptDeniedError();
      this.connection(scope, message);
      this.staged.delete(receipt);
      return Object.freeze([...staged.ids]);
    } catch (error: unknown) {
      dependencyFailure(error);
    }
  }

  private async recordedIds(
    scope: TransactionScope,
    staged: StagedReferences,
  ): Promise<ReadonlySet<string>> {
    const { message, ids } = staged;
    const db = this.connection(scope, message);
    const stored = new Set<string>();
    for (let offset = 0; offset < ids.length; offset += ownerBatchSize) {
      const rows = await db
        .select({ id: attachments.id })
        .from(attachments)
        .where(
          and(
            eq(attachments.tenantId, scope.tenantId),
            eq(attachments.messageId, message.messageId),
            eq(attachments.subjectId, message.subjectId),
            eq(attachments.conversationId, message.conversationId),
            eq(attachments.accountId, message.accountId),
            eq(attachments.dialogGeneration, message.dialogGeneration),
            eq(attachments.historySubjectId, message.subjectId),
            eq(attachments.historyGeneration, message.dialogGeneration),
            inArray(attachments.id, ids.slice(offset, offset + ownerBatchSize)),
          ),
        );
      this.connection(scope, message);
      for (const row of rows) stored.add(row.id);
    }
    return stored;
  }

  private bindingConnection(scope: TransactionScope, input: AttachmentBindingRelocation) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    for (const subjectId of [input.sourceSubjectId, input.targetSubjectId])
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: subjectId,
        mode: 'exclusive',
      });
    return this.database.resolve(scope, binding);
  }

  private connection(scope: TransactionScope, message: RecordedAttachmentMessage) {
    if (message.tenantId !== scope.tenantId) throw new AttachmentReceiptDeniedError();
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
      resourceId: message.subjectId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: message.messageId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}

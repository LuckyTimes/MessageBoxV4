import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { attachmentKinds } from '../domain/attachment-descriptors.js';
import {
  HistoryAttachmentsFacade,
  type HistoricalAttachmentRequest,
  type HistoryAttachmentRequest,
  type HistoryAttachmentResult,
} from '../application/history-attachments.facade.js';
import { attachments } from './persistence/attachments.table.js';

const generation = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const routeSchema = z.strictObject({
  tenantId: z.uuid(),
  subjectId: z.uuid(),
  messageId: z.uuid(),
  conversationId: z.uuid(),
  accountId: z.uuid(),
});
const requestSchema = z.strictObject({
  message: routeSchema.extend({ dialogGeneration: generation }),
  attachmentIds: z.array(z.uuid()),
});
const historicalRequestSchema = z.strictObject({
  message: routeSchema,
  attachmentIds: z.array(z.uuid()),
  binding: z
    .strictObject({
      historySubjectId: z.uuid().nullable(),
      dialogGeneration: generation,
    })
    .nullable(),
});
const descriptorSchema = routeSchema.extend({
  id: z.uuid(),
  kind: z.enum(attachmentKinds),
  dialogGeneration: generation,
  historyGeneration: generation.nullable(),
  historySubjectId: z.uuid().nullable(),
});
type Descriptor = z.infer<typeof descriptorSchema>;
type Request = Readonly<{
  message: Readonly<z.infer<typeof routeSchema>>;
  attachmentIds: readonly string[];
  dialogGeneration: number | null;
  historySubjectId: string | null;
}>;

function requireBinding(row: Descriptor, request: Request): void {
  const message = request.message;
  const current = request.historySubjectId === null;
  const matchesGeneration = current
    ? row.historyGeneration === null && row.dialogGeneration === request.dialogGeneration
    : row.historyGeneration === request.dialogGeneration;
  if (
    row.tenantId !== message.tenantId ||
    row.subjectId !== message.subjectId ||
    row.messageId !== message.messageId ||
    row.conversationId !== message.conversationId ||
    row.accountId !== message.accountId ||
    !matchesGeneration ||
    row.historySubjectId !== request.historySubjectId
  )
    throw new DatabaseUnavailableError();
}

function projectDescriptors(
  requests: readonly Request[],
  rows: readonly Descriptor[],
): readonly HistoryAttachmentResult[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  if (byId.size !== rows.length) throw new DatabaseUnavailableError();
  return Object.freeze(
    requests.map((request) =>
      Object.freeze({
        messageId: request.message.messageId,
        attachments: Object.freeze(
          request.attachmentIds.map((id) => {
            const row = byId.get(id);
            if (!row) throw new DatabaseUnavailableError();
            requireBinding(row, request);
            return Object.freeze({ id: row.id, kind: row.kind });
          }),
        ),
      }),
    ),
  );
}

@Injectable()
export class PostgresHistoryAttachments extends HistoryAttachmentsFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async read(
    scope: TransactionScope,
    input: readonly HistoryAttachmentRequest[],
  ): Promise<readonly HistoryAttachmentResult[]> {
    const parsed = z.array(requestSchema).safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    return this.readDescriptors(
      scope,
      parsed.data.map(({ message: { dialogGeneration, ...message }, attachmentIds }) => ({
        message,
        attachmentIds,
        dialogGeneration,
        historySubjectId: null,
      })),
      'current',
    );
  }

  async readHistorical(
    scope: TransactionScope,
    input: readonly HistoricalAttachmentRequest[],
  ): Promise<readonly HistoryAttachmentResult[]> {
    const parsed = z.array(historicalRequestSchema).safeParse(input);
    if (
      !parsed.success ||
      parsed.data.some(
        ({ attachmentIds, binding }) => (attachmentIds.length === 0) !== (binding === null),
      )
    )
      throw new DatabaseUnavailableError();
    return this.readDescriptors(
      scope,
      parsed.data.map(({ message, attachmentIds, binding }) => ({
        message,
        attachmentIds,
        dialogGeneration: binding?.dialogGeneration ?? null,
        historySubjectId: binding?.historySubjectId ?? null,
      })),
      'historical',
    );
  }

  private async readDescriptors(
    scope: TransactionScope,
    requests: readonly Request[],
    mode: 'current' | 'historical',
  ): Promise<readonly HistoryAttachmentResult[]> {
    const ids = requests.flatMap((request) => request.attachmentIds);
    const messageIds = requests.map((request) => request.message.messageId);
    if (new Set(ids).size !== ids.length || new Set(messageIds).size !== messageIds.length)
      throw new DatabaseUnavailableError();
    this.connection(scope, requests);
    const historical = mode === 'historical';
    const rows: Descriptor[] = [];
    try {
      for (let offset = 0; offset < ids.length; offset += 100) {
        const stored = await this.connection(scope, requests)
          .select({
            id: attachments.id,
            kind: attachments.kind,
            tenantId: attachments.tenantId,
            subjectId: attachments.subjectId,
            messageId: attachments.messageId,
            conversationId: attachments.conversationId,
            accountId: attachments.accountId,
            dialogGeneration: attachments.dialogGeneration,
            historyGeneration: historical ? attachments.historyGeneration : sql<null>`null`,
            historySubjectId: historical ? attachments.historySubjectId : sql<null>`null`,
          })
          .from(attachments)
          .where(
            and(
              eq(attachments.tenantId, scope.tenantId),
              inArray(attachments.id, ids.slice(offset, offset + 100)),
              historical ? eq(attachments.isTombstone, false) : undefined,
            ),
          );
        this.connection(scope, requests);
        const parsed = z.array(descriptorSchema).safeParse(stored);
        if (!parsed.success) throw new DatabaseUnavailableError();
        rows.push(...parsed.data);
      }
      const result = projectDescriptors(requests, rows);
      this.connection(scope, requests);
      return result;
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }

  private connection(scope: TransactionScope, requests: readonly Request[]) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    for (const request of requests) {
      if (request.message.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: request.message.subjectId,
        mode: 'shared',
      });
    }
    return this.database.resolve(scope, binding);
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import {
  DATABASE,
  TenantDatabase,
  sqlState,
  type DatabaseConnection,
} from '#platform/database/transaction';
import { TransactionBusyError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  archiveCommandLocks,
  DeletionPreviewAuthority,
  DeletionPreviewRepository,
  DialogArchive,
  DialogArchiveOperation,
  DialogDeletionPreview,
} from '../application/dialog-delete.js';
import {
  DeletionVersionConflictError,
  type ArchiveCommand,
  type ArchiveResponse,
  type DeletionPreviewSnapshot,
  type DeletionSubjectSnapshot,
} from '../domain/dialog-delete.js';
import { DialogArchiveOutcome } from '../application/dialog-archive-outcome.js';
import { conversations } from './persistence/conversations.table.js';
import { responsibilities } from './persistence/dialog-sessions.table.js';
import { messages } from './persistence/messages.table.js';
import { outgoingOutbox, sendAttempts } from './persistence/outgoing-command.table.js';
import { subjects } from './persistence/subjects.table.js';

@Injectable()
export class PostgresDeletionPreview extends DeletionPreviewRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async find(scope: TransactionScope, subjectId: string): Promise<DeletionPreviewSnapshot | null> {
    const { tenantId } = scope;
    const db = this.connection(scope, subjectId, 'shared');
    const [row] = await db
      .select({
        id: subjects.id,
        kind: subjects.kind,
        version: subjects.version,
        assignmentVersion: subjects.assignmentVersion,
        dialogGeneration: subjects.dialogGeneration,
        archivedAt: subjects.archivedAt,
        currentGroupId: subjects.currentGroupId,
        activeSessionId: responsibilities.id,
      })
      .from(subjects)
      .leftJoin(
        responsibilities,
        and(
          eq(responsibilities.tenantId, subjects.tenantId),
          eq(responsibilities.subjectId, subjects.id),
          isNull(responsibilities.endedAt),
        ),
      )
      .where(and(eq(subjects.tenantId, tenantId), eq(subjects.id, subjectId)));
    if (row === undefined) return null;
    const channels = await db
      .select({ accountId: conversations.accountId, conversationId: conversations.id })
      .from(conversations)
      .where(and(eq(conversations.tenantId, tenantId), eq(conversations.subjectId, row.id)));
    const { archivedAt, ...subject } = row;
    return { subject: { ...subject, archived: archivedAt !== null }, channels };
  }

  async discoverAccounts(scope: TransactionScope, subjectId: string): Promise<readonly string[]> {
    const { tenantId } = scope;
    const db = this.authorityConnection(scope);
    const accounts = await db
      .selectDistinct({ id: conversations.accountId })
      .from(conversations)
      .where(and(eq(conversations.tenantId, tenantId), eq(conversations.subjectId, subjectId)));
    return accounts.map(({ id }) => id).sort();
  }

  async prepareArchive(
    scope: TransactionScope,
    subject: DeletionSubjectSnapshot,
  ): Promise<boolean> {
    const db = this.connection(scope, subject.id, 'exclusive');
    try {
      await this.lockArchiveRows(db, scope.tenantId, subject);
      await this.suppressUnsent(db, scope.tenantId, subject);
    } catch (error) {
      if (sqlState(error) === '55P03') throw new TransactionBusyError();
      throw error;
    }
    return this.hasUnresolvedSend(db, scope.tenantId, subject.id);
  }

  private async hasUnresolvedSend(
    db: DatabaseConnection,
    tenantId: string,
    subjectId: string,
  ): Promise<boolean> {
    // Rebind moves the conversation and message, while the outbox retains its original subject.
    const [unresolved] = await db
      .select({ id: sendAttempts.id })
      .from(conversations)
      .innerJoin(
        messages,
        and(
          eq(messages.tenantId, conversations.tenantId),
          eq(messages.subjectId, conversations.subjectId),
          eq(messages.accountId, conversations.accountId),
          eq(messages.conversationId, conversations.id),
        ),
      )
      .innerJoin(
        outgoingOutbox,
        and(
          eq(outgoingOutbox.tenantId, messages.tenantId),
          eq(outgoingOutbox.accountId, messages.accountId),
          eq(outgoingOutbox.conversationId, messages.conversationId),
          eq(outgoingOutbox.messageId, messages.id),
        ),
      )
      .innerJoin(
        sendAttempts,
        and(
          eq(sendAttempts.tenantId, outgoingOutbox.tenantId),
          eq(sendAttempts.messageId, outgoingOutbox.messageId),
          eq(sendAttempts.id, outgoingOutbox.currentAttemptId),
        ),
      )
      .where(
        and(
          eq(conversations.tenantId, tenantId),
          eq(conversations.subjectId, subjectId),
          inArray(sendAttempts.status, ['sending', 'unknown']),
        ),
      )
      .limit(1);
    return unresolved !== undefined;
  }

  private async lockArchiveRows(
    db: DatabaseConnection,
    tenantId: string,
    subject: DeletionSubjectSnapshot,
  ): Promise<void> {
    const [locked] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.tenantId, tenantId), eq(subjects.id, subject.id)))
      .for('no key update', { noWait: true });
    if (locked === undefined) throw new DeletionVersionConflictError();
    if (subject.activeSessionId === null) return;
    const [active] = await db
      .select({ id: responsibilities.id })
      .from(responsibilities)
      .where(
        and(
          eq(responsibilities.tenantId, tenantId),
          eq(responsibilities.subjectId, subject.id),
          eq(responsibilities.id, subject.activeSessionId),
          isNull(responsibilities.endedAt),
        ),
      )
      .for('no key update', { noWait: true });
    if (active === undefined) throw new DeletionVersionConflictError();
  }

  private async suppressUnsent(
    db: DatabaseConnection,
    tenantId: string,
    subject: DeletionSubjectSnapshot,
  ): Promise<void> {
    // Use the worker's terminal schedule only when no initiation was recorded.
    await db.execute(sql`
      WITH unsent AS (
        SELECT o.id
        FROM messaging.outgoing_outbox o
        JOIN messaging.send_attempts a ON a.tenant_id = o.tenant_id
          AND a.message_id = o.message_id AND a.id = o.current_attempt_id
        JOIN messaging.messages m ON m.tenant_id = o.tenant_id AND m.id = o.message_id
          AND m.subject_id = o.subject_id AND m.account_id = o.account_id
          AND m.conversation_id = o.conversation_id
        JOIN messaging.conversations c ON c.tenant_id = o.tenant_id AND c.id = o.conversation_id
          AND c.account_id = o.account_id AND c.subject_id = o.subject_id
        WHERE o.tenant_id = ${tenantId}::uuid AND o.subject_id = ${subject.id}::uuid
          AND o.dialog_generation <= ${subject.dialogGeneration}
          AND o.initiation_count = 0 AND o.prepared_dispatch IS NULL
          AND o.next_run_at <> 'infinity'::timestamptz
          AND a.status = 'queued' AND a.native_identity_fingerprint IS NULL AND a.external_id IS NULL
          AND m.status = 'queued' AND m.external_id IS NULL
        ORDER BY o.id
        FOR UPDATE OF o NOWAIT
      )
      UPDATE messaging.outgoing_outbox o
      SET next_run_at = 'infinity'::timestamptz, updated_at = clock_timestamp()
      FROM unsent WHERE o.tenant_id = ${tenantId}::uuid AND o.id = unsent.id
    `);
  }

  private connection(scope: TransactionScope, subjectId: string, mode: 'shared' | 'exclusive') {
    const { tenantId } = scope;
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subjectId,
      mode,
    });
    return this.authorityConnection(scope);
  }

  private authorityConnection(scope: TransactionScope) {
    const { tenantId } = scope;
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}

@Injectable()
export class PostgresDialogArchive extends DialogArchive {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly snapshots: DialogDeletionPreview,
    private readonly operation: DialogArchiveOperation,
  ) {
    super();
  }

  async execute(headers: LocalMutationHeaders, input: ArchiveCommand): Promise<ArchiveResponse> {
    const command = { ...input, subjectId: input.subjectId.toLowerCase() };
    const captured = Object.freeze({ ...headers });
    const discovered = await this.withMutation(captured, (intent) => {
      const { tenantId } = this.mutations.resolve(intent);
      const proof = this.mutations.proof(intent);
      return this.snapshots.discover({ proof, tenantId, subjectId: command.subjectId }, 'nowait');
    });
    return this.withMutation(captured, (intent) => this.run(intent, command, discovered));
  }

  private async withMutation<T>(
    headers: LocalMutationHeaders,
    work: (intent: object) => Promise<T>,
  ): Promise<T> {
    const intent = await this.mutations.prepare(headers);
    try {
      return await work(intent);
    } finally {
      this.mutations.finish(intent);
    }
  }

  private run(
    intent: object,
    command: ArchiveCommand,
    discovered: readonly string[],
  ): Promise<ArchiveResponse> {
    const binding = this.mutations.resolve(intent);
    const proof = this.mutations.proof(intent);
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'archive:' + command.subjectId,
        lockWait: 'nowait',
        locks: archiveCommandLocks(
          binding,
          command.subjectId,
          command.idempotencyKey,
          discovered,
        ),
      },
      async (scope) => {
        const result = await this.operation.execute(scope, proof, command, discovered);
        await this.mutations.revalidate(scope, intent);
        return result;
      },
    );
  }
}

export const deletionPreviewProviders = [
  DeletionPreviewAuthority,
  DialogArchiveOperation,
  DialogArchiveOutcome,
  { provide: DialogArchive, useClass: PostgresDialogArchive },
  DialogDeletionPreview,
  { provide: DeletionPreviewRepository, useClass: PostgresDeletionPreview },
];

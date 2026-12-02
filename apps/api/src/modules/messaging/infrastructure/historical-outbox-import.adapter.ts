import { isDeepStrictEqual } from 'node:util';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { HistoryAccount, HistoryAccountsFacade } from '#modules/connections';
import type { DatabaseConnection, TenantDatabase } from '#platform/database/transaction';
import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import {
  HistoricalOutboxImportRejected,
  historicalOutboxLocks,
  prepareHistoricalOutboxImport,
  type HistoricalOutboxImportGraph,
  type HistoricalOutboxImportRequest,
} from '../application/historical-outbox-import.js';
import type {
  HistoricalOutboxCommandReceipt,
  HistoricalOutboxImportReceipt,
} from '../domain/historical-outbox.js';
import { conversations } from './persistence/conversations.table.js';
import { dialogCommands } from './persistence/dialog-commands.table.js';
import { responsibilities } from './persistence/dialog-sessions.table.js';
import { messages } from './persistence/messages.table.js';
import { outgoingOutbox, sendAttempts } from './persistence/outgoing-command.table.js';
import { subjects } from './persistence/subjects.table.js';

const operation = 'historical_outbox_import';
const databaseMarker = 'messagebox-fixture:mb4020_mb4047_j_078';

async function requireSyntheticTarget(db: DatabaseConnection): Promise<void> {
  const identity = await db.execute<{ allowed: boolean }>(sql`
    SELECT current_database() = 'mb4_synthetic_verify'
      AND current_user = 'mb4_runtime'
      AND (inet_server_addr() IS NULL OR inet_server_addr() IN ('127.0.0.1'::inet, '::1'::inet))
      AND shobj_description(d.oid, 'pg_database') = ${databaseMarker} AS allowed
    FROM pg_database d WHERE d.datname = current_database()
  `);
  if (identity.rows[0]?.allowed !== true) throw new HistoricalOutboxImportRejected();
}

async function hasCommittedCommand(
  db: DatabaseConnection,
  expected: HistoricalOutboxCommandReceipt,
): Promise<boolean> {
  const [stored] = await db
    .select()
    .from(dialogCommands)
    .where(
      and(
        eq(dialogCommands.tenantId, expected.tenantId),
        eq(dialogCommands.actorUserId, expected.sourceCommand.actorId),
        eq(dialogCommands.clientKey, expected.sourceCommand.key),
      ),
    );
  if (!stored) return false;
  if (
    stored.operation !== operation ||
    stored.requestHash !== expected.sourceCommand.requestHash ||
    stored.subjectId !== expected.subjectId ||
    stored.resultId !== expected.messageId ||
    stored.result.kind !== 'historical_outbox' ||
    !Number.isSafeInteger(stored.result.subjectVersion) ||
    stored.result.subjectVersion < 0 ||
    !isDeepStrictEqual(stored.result, { ...expected, subjectVersion: stored.result.subjectVersion })
  )
    throw new HistoricalOutboxImportRejected();
  return true;
}

async function targetContext(db: DatabaseConnection, row: HistoricalOutboxCommandReceipt) {
  const [context] = await db
    .select({
      groupId: responsibilities.groupId,
      subjectVersion: subjects.version,
      dialogGeneration: subjects.dialogGeneration,
    })
    .from(subjects)
    .innerJoin(
      conversations,
      and(
        eq(conversations.tenantId, subjects.tenantId),
        eq(conversations.subjectId, subjects.id),
        eq(conversations.id, row.conversationId),
        eq(conversations.accountId, row.accountId),
        eq(conversations.externalId, row.externalConversationId),
      ),
    )
    .innerJoin(
      responsibilities,
      and(
        eq(responsibilities.tenantId, subjects.tenantId),
        eq(responsibilities.subjectId, subjects.id),
        eq(responsibilities.id, row.sessionId),
      ),
    )
    .where(
      and(
        eq(subjects.tenantId, row.tenantId),
        eq(subjects.id, row.subjectId),
        eq(subjects.assignmentVersion, row.assignmentVersion),
        isNull(subjects.archivedAt),
      ),
    );
  if (!context) throw new HistoricalOutboxImportRejected();
  return context;
}

async function insertGraph(
  db: DatabaseConnection,
  graph: HistoricalOutboxImportGraph,
  account: HistoryAccount,
): Promise<void> {
  const row = graph.receipt;
  const context = await targetContext(db, row);
  await insertMessage(db, graph, context.groupId);
  await db.insert(sendAttempts).values(
    row.attempts.map((attempt) => ({
      ...attempt,
      tenantId: row.tenantId,
      messageId: row.messageId,
      retryable: false,
    })),
  );
  await db.insert(outgoingOutbox).values({
    id: row.outboxId,
    tenantId: row.tenantId,
    intentId: row.outboxId,
    messageId: row.messageId,
    currentAttemptId: row.currentAttemptId,
    subjectId: row.subjectId,
    accountId: row.accountId,
    conversationId: row.conversationId,
    actorUserId: row.sourceCommand.actorId,
    sessionId: row.sessionId,
    originalGroupId: context.groupId,
    subjectVersion: context.subjectVersion,
    assignmentVersion: row.assignmentVersion,
    dialogGeneration: context.dialogGeneration,
    accountGeneration: account.accountGeneration,
    accountConfigVersion: account.configVersion,
    // A legacy claim is evidence in the receipt. Worker routing requires a V4 origin binding.
    originalSessionReference: null,
    originalCommandKey: null,
  });
  await insertCommand(db, row, context.subjectVersion);
}

async function insertMessage(
  db: DatabaseConnection,
  graph: HistoricalOutboxImportGraph,
  groupId: string,
): Promise<void> {
  const row = graph.receipt;
  await db.insert(messages).values({
    id: row.messageId,
    tenantId: row.tenantId,
    subjectId: row.subjectId,
    sessionId: row.sessionId,
    accountId: row.accountId,
    conversationId: row.conversationId,
    historyGroupId: groupId,
    direction: 'outbound',
    source: 'local',
    author: graph.message.author,
    text: graph.message.text,
    status: row.state,
    // This projection supplies the first attempt timestamp as the only historical time for the message.
    occurredAt: graph.initialAttemptAt,
  });
}

async function insertCommand(
  db: DatabaseConnection,
  row: HistoricalOutboxCommandReceipt,
  subjectVersion: number,
): Promise<void> {
  await db.insert(dialogCommands).values({
    tenantId: row.tenantId,
    actorUserId: row.sourceCommand.actorId,
    clientKey: row.sourceCommand.key,
    operation,
    requestHash: row.sourceCommand.requestHash,
    subjectId: row.subjectId,
    resultId: row.messageId,
    result: { ...row, subjectVersion },
  });
}

/** Operated by local fixture tooling, outside the server module and worker composition. */
export class PostgresHistoricalOutboxImport {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly database: TenantDatabase,
    private readonly accounts: HistoryAccountsFacade,
  ) {}

  async apply(request: HistoricalOutboxImportRequest): Promise<HistoricalOutboxImportReceipt> {
    const receipt = await this.run(request, 'apply');
    if (!receipt) throw new HistoricalOutboxImportRejected();
    return receipt;
  }

  readback(request: HistoricalOutboxImportRequest): Promise<HistoricalOutboxImportReceipt | null> {
    return this.run(request, 'readback');
  }

  private async run(
    request: HistoricalOutboxImportRequest,
    mode: 'apply' | 'readback',
  ): Promise<HistoricalOutboxImportReceipt | null> {
    const { tenantId, batch, graphs } = prepareHistoricalOutboxImport(request);
    const locks = historicalOutboxLocks(tenantId, graphs);
    return this.transactions.run(
      {
        admission: request.admission,
        operationId: operation + ':' + batch.batchSha256,
        locks,
        dbOnlyAttempts: 1,
      },
      async (scope) => {
        const db = this.connection(scope, tenantId);
        await requireSyntheticTarget(db);
        let committed = 0;
        for (const graph of graphs) {
          if (await hasCommittedCommand(db, graph.receipt)) committed += 1;
        }
        if (committed !== graphs.length) {
          if (committed !== 0) throw new HistoricalOutboxImportRejected();
          if (mode === 'readback') return null;
          await this.insertBatch(scope, db, graphs);
        }
        return {
          protocol: 'messaging-historical-outbox-fixture-v1',
          outcome: 'committed',
          tenantId,
          batch,
          commands: graphs.map(({ receipt }) => receipt),
        };
      },
    );
  }

  private async insertBatch(
    scope: TransactionScope,
    db: DatabaseConnection,
    graphs: readonly HistoricalOutboxImportGraph[],
  ): Promise<void> {
    const available = await this.accounts.read(scope, {
      accountIds: graphs.map(({ receipt }) => receipt.accountId),
    });
    for (const graph of graphs) {
      const account = available.find(({ accountId }) => accountId === graph.receipt.accountId);
      if (account?.provider !== graph.receipt.provider || account.effectiveCutoff !== null)
        throw new HistoricalOutboxImportRejected();
      await insertGraph(db, graph, account);
    }
  }

  private connection(scope: TransactionScope, tenantId: string): DatabaseConnection {
    const gate: LockKey = {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    };
    return this.database.resolve(scope, this.transactions.assertActive(scope, gate));
  }
}

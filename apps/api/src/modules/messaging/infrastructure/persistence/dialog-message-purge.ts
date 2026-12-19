import { createHash } from 'node:crypto';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { DatabaseConnection, TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  DialogMessagePurgeParticipant,
  PurgeBoundary,
  PurgeMessageIdentity,
  PurgeMessageInventory,
  PurgeTarget,
} from '../../application/dialog-purge-participant.js';
import { compareDeletionChannels } from '../../domain/dialog-delete.js';
import { conversations } from './conversations.table.js';
import { dialogPurgeBoundaries, dialogPurgeRoutes } from './dialog-purge-state.js';
import { messages } from './messages.table.js';

const maxMessages = 2048;

export class PostgresDialogMessagePurge implements DialogMessagePurgeParticipant {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly database: TenantDatabase,
  ) {}

  async inspect(scope: TransactionScope, target: PurgeTarget): Promise<PurgeMessageInventory> {
    const db = this.connection(scope, target);
    await requireRoutes(db, target);
    return inspectRows(db, target);
  }

  async stage(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    inventory: PurgeMessageInventory,
  ): Promise<boolean> {
    const db = this.connection(scope, target);
    if (
      !matchesBoundary(target, boundary) ||
      !(await storedBoundary(db, target.tenantId, boundary))
    )
      return false;
    await requireRoutes(db, target);
    const current = await inspectRows(db, target);
    if (
      current.revision !== inventory.revision ||
      inventoryRevision(inventory.identities) !== current.revision
    )
      return false;
    await db
      .insert(dialogPurgeRoutes)
      .values(
        target.channels.map(({ accountId, conversationId }) => ({
          tenantId: scope.tenantId,
          boundaryId: boundary.id,
          accountId,
          conversationId,
        })),
      )
      .onConflictDoNothing();
    const ids = current.identities.map(({ id }) => id);
    if (ids.length === 0) return true;
    const erased = await db
      .delete(messages)
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.subjectId, target.subject.id),
          inArray(messages.id, ids),
        ),
      )
      .returning({ id: messages.id });
    if (erased.length !== ids.length) throw new DatabaseUnavailableError();
    return true;
  }

  async reconciled(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
  ): Promise<boolean> {
    const db = this.connection(scope, target);
    if (!(await storedBoundary(db, target.tenantId, boundary))) return false;
    await requireRoutes(db, target);
    const stamps = await db
      .select({
        accountId: dialogPurgeRoutes.accountId,
        conversationId: dialogPurgeRoutes.conversationId,
      })
      .from(dialogPurgeRoutes)
      .where(
        and(
          eq(dialogPurgeRoutes.tenantId, scope.tenantId),
          eq(dialogPurgeRoutes.boundaryId, boundary.id),
        ),
      );
    const expected = target.channels.map(({ accountId, conversationId }) => ({
      accountId,
      conversationId,
    }));
    return (
      target.subject.dialogGeneration === boundary.dialogGeneration &&
      target.subject.version === boundary.subjectVersion &&
      target.subject.id === boundary.subjectId &&
      routeVersion(target) === boundary.routeVersion &&
      JSON.stringify(stamps.sort(compareDeletionChannels)) ===
        JSON.stringify(expected.sort(compareDeletionChannels)) &&
      (await inspectRows(db, target)).identities.length === 0
    );
  }

  private connection(scope: TransactionScope, { tenantId, subject, channels }: PurgeTarget) {
    if (tenantId !== scope.tenantId || channels.length === 0) throw new DatabaseUnavailableError();
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subject.id,
      mode: 'exclusive',
    });
    for (const { accountId } of channels)
      this.transactions.assertActive(scope, {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: accountId,
        mode: 'shared',
      });
    return this.database.resolve(scope, binding);
  }
}

async function requireRoutes(db: DatabaseConnection, target: PurgeTarget): Promise<void> {
  const c = conversations;
  const rows = await db
    .select({
      accountId: c.accountId,
      conversationId: c.id,
      peerId: c.externalId,
      kind: c.kind,
    })
    .from(c)
    .where(and(eq(c.tenantId, target.tenantId), eq(c.subjectId, target.subject.id)))
    .limit(target.channels.length + 1);
  const planned = target.channels.map(({ accountId, conversationId, peerId }) => ({
    accountId,
    conversationId,
    peerId,
    kind: 'direct',
  }));
  if (
    JSON.stringify(rows.sort(compareDeletionChannels)) !==
    JSON.stringify(planned.sort(compareDeletionChannels))
  )
    throw new DatabaseUnavailableError();
}

async function inspectRows(
  db: DatabaseConnection,
  target: PurgeTarget,
): Promise<PurgeMessageInventory> {
  const accounts = new Map(
    target.channels.map((channel) => [channel.conversationId, channel.accountId]),
  );
  const rows = await db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.tenantId, target.tenantId),
        or(
          eq(messages.subjectId, target.subject.id),
          inArray(messages.conversationId, [...accounts.keys()]),
        ),
      ),
    )
    .orderBy(messages.id)
    .limit(maxMessages + 1);
  if (
    rows.length > maxMessages ||
    rows.some(
      (row) =>
        row.subjectId !== target.subject.id || accounts.get(row.conversationId) !== row.accountId,
    )
  )
    throw new DatabaseUnavailableError();
  const identities = rows.map(({ id, accountId, conversationId, externalId }) => ({
    kind: 'message' as const,
    id,
    accountId,
    conversationId,
    externalId,
  }));
  return { revision: inventoryRevision(identities), identities };
}

function inventoryRevision(identities: readonly PurgeMessageIdentity[]): string {
  const keys = identities.map(({ kind, id, accountId, conversationId, externalId }) =>
    JSON.stringify([kind, id, accountId, conversationId, externalId]),
  );
  return digest(['mb4-message-purge-v1', keys.sort()]);
}

function matchesBoundary(target: PurgeTarget, boundary: PurgeBoundary): boolean {
  return (
    target.subject.id === boundary.subjectId &&
    target.subject.dialogGeneration === boundary.previousGeneration &&
    boundary.dialogGeneration === boundary.previousGeneration + 1 &&
    routeVersion(target) === boundary.routeVersion
  );
}

async function storedBoundary(db: DatabaseConnection, tenantId: string, boundary: PurgeBoundary) {
  const b = dialogPurgeBoundaries;
  const [stored] = await db
    .select({ id: b.id })
    .from(b)
    .where(
      and(
        eq(b.tenantId, tenantId),
        eq(b.id, boundary.id),
        eq(b.subjectId, boundary.subjectId),
        eq(b.previousGeneration, boundary.previousGeneration),
        eq(b.dialogGeneration, boundary.dialogGeneration),
        eq(b.subjectVersion, boundary.subjectVersion),
        eq(b.confirmationVersion, boundary.confirmationVersion),
        eq(b.routeVersion, boundary.routeVersion),
      ),
    );
  return stored !== undefined;
}

function routeVersion({ channels }: PurgeTarget): string {
  return digest([
    'mb4-purge-route-v1',
    [...channels]
      .sort(compareDeletionChannels)
      .map((channel) => [
        channel.accountId,
        channel.conversationId,
        channel.accountGeneration,
        channel.accountConfigVersion,
        channel.peerId,
      ]),
  ]);
}

function digest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

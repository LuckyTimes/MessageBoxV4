import { randomUUID } from 'node:crypto';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import type { TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DialogPurgeRepository } from '../../application/dialog-purge-planning.js';
import {
  purgeIdentityKey,
  type PurgeBoundary,
  type PurgeIdentity,
  type PurgeTarget,
} from '../../domain/dialog-delete.js';
import { purgeSetting } from './dialog-purge-dispatch.table.js';
import { conversations } from './conversations.table.js';
import {
  dialogPurgeBoundaries,
  dialogPurgeRoutes,
  dialogPurgeTombstones,
} from './dialog-purge-state.js';
import { messages } from './messages.table.js';

export class PostgresDialogPurgeRepository extends DialogPurgeRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly database: TenantDatabase,
  ) {
    super();
  }

  async channels(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<readonly { accountId: string; conversationId: string; peerId: string }[]> {
    const result = await this.connection(scope, subjectId, 'exclusive')
      .select({
        accountId: conversations.accountId,
        conversationId: conversations.id,
        peerId: conversations.externalId,
      })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.subjectId, subjectId),
          eq(conversations.kind, 'direct'),
        ),
      );
    for (const row of result) this.account(scope, row.accountId);
    return result;
  }

  async verifyMessages(
    scope: TransactionScope,
    target: PurgeTarget,
    planned: readonly PurgeIdentity[],
  ): Promise<void> {
    const { subject, channels } = target;
    const exact = new Set(planned.filter(({ kind }) => kind === 'message').map(purgeIdentityKey));
    const rows = await this.connection(scope, subject.id, 'exclusive')
      .select({
        subjectId: messages.subjectId,
        id: messages.id,
        accountId: messages.accountId,
        conversationId: messages.conversationId,
        externalId: messages.externalId,
      })
      .from(messages)
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          or(
            eq(messages.subjectId, subject.id),
            inArray(
              messages.conversationId,
              channels.map(({ conversationId }) => conversationId),
            ),
          ),
        ),
      )
      .limit(exact.size + 1);
    if (
      rows.some(
        (row) =>
          row.subjectId !== subject.id || !exact.has(purgeIdentityKey({ ...row, kind: 'message' })),
      )
    )
      throw new DatabaseUnavailableError();
  }

  async insert(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    identities: readonly PurgeIdentity[],
  ): Promise<void> {
    const db = this.connection(scope, boundary.subjectId, 'exclusive');
    await db.execute(sql`select set_config(${purgeSetting},${boundary.id},true)`);
    await db.insert(dialogPurgeBoundaries).values({ ...boundary, tenantId: scope.tenantId });
    await db.insert(dialogPurgeRoutes).values(
      target.channels.map(({ accountId, conversationId }) => ({
        tenantId: scope.tenantId,
        boundaryId: boundary.id,
        accountId,
        conversationId,
      })),
    );
    if (identities.length === 0) return;
    await db.insert(dialogPurgeTombstones).values(
      identities.map((identity) => ({
        id: randomUUID(),
        tenantId: scope.tenantId,
        boundaryId: boundary.id,
        accountId: identity.accountId,
        conversationId: identity.conversationId,
        kind: identity.kind,
        identityId: identity.id,
        externalId: identity.kind === 'message' ? identity.externalId : null,
        nativeGeneration: identity.kind === 'call' ? identity.nativeGeneration : null,
      })),
    );
  }

  private account(scope: TransactionScope, accountId: string): void {
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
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

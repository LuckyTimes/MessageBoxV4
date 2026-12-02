import { randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CommunitySnapshots } from '../application/communities.js';
import {
  maxCommunityChildren,
  type CommunityRootBinding,
  type CommunitySnapshot,
} from '../domain/communities.js';
import { communitySnapshots } from './persistence/communities.table.js';

const snapshotChildren = z
  .array(
    z.strictObject({
      id: z.string().min(1),
      title: z.string().nullable(),
      kind: z.enum(['group', 'channel']),
    }),
  )
  .max(maxCommunityChildren);

function checkedChildren(rootId: string, children: unknown) {
  const parsed = snapshotChildren.safeParse(children);
  if (!parsed.success) throw new DatabaseUnavailableError();

  const ids = new Set([rootId]);
  for (const child of parsed.data) {
    if (ids.has(child.id)) throw new DatabaseUnavailableError();
    ids.add(child.id);
  }
  return parsed.data;
}

function isCounter(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function snapshotChanges(snapshot: CommunitySnapshot) {
  const { account, rootId, rootRevision } = snapshot.root;
  const { provider, accountGeneration, configVersion, resourceRevision } = account;
  if (
    ![accountGeneration, configVersion, resourceRevision, rootRevision].every(isCounter) ||
    resourceRevision < 1
  )
    throw new DatabaseUnavailableError();

  return {
    provider,
    accountGeneration,
    configVersion,
    resourceRevision,
    rootRevision,
    generation: snapshot.generation,
    title: snapshot.title,
    children: checkedChildren(rootId, snapshot.children),
  };
}

function byRoot({ account, rootId }: CommunityRootBinding) {
  return and(
    eq(communitySnapshots.tenantId, account.tenantId),
    eq(communitySnapshots.accountId, account.accountId),
    eq(communitySnapshots.rootId, rootId),
  );
}

function restore(row: typeof communitySnapshots.$inferSelect): CommunitySnapshot {
  return {
    root: {
      account: {
        tenantId: row.tenantId,
        accountId: row.accountId,
        provider: row.provider,
        accountGeneration: row.accountGeneration,
        configVersion: row.configVersion,
        resourceRevision: row.resourceRevision,
      },
      rootId: row.rootId,
      rootRevision: row.rootRevision,
    },
    generation: row.generation,
    title: row.title,
    children: checkedChildren(row.rootId, row.children),
  };
}

export class PostgresCommunitySnapshots extends CommunitySnapshots {
  constructor(
    private readonly database: TenantDatabase,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }

  override async latest(
    scope: TransactionScope,
    root: CommunityRootBinding,
  ): Promise<CommunitySnapshot | null> {
    const database = this.database.resolve(scope, this.binding(scope, root));
    const [row] = await database.select().from(communitySnapshots).where(byRoot(root));
    this.binding(scope, root);
    return row ? restore(row) : null;
  }

  override async publish(
    scope: TransactionScope,
    { expectedGeneration, snapshot }: Parameters<CommunitySnapshots['publish']>[1],
  ): Promise<boolean> {
    const { root, generation } = snapshot;
    const database = this.database.resolve(scope, this.binding(scope, root));
    if (
      !isCounter(expectedGeneration) ||
      !Number.isSafeInteger(generation) ||
      generation !== expectedGeneration + 1
    )
      throw new DatabaseUnavailableError();

    const changes = snapshotChanges(snapshot);
    const { tenantId, accountId } = root.account;
    const returned = { generation: communitySnapshots.generation };
    const rows = await (expectedGeneration === 0
      ? database
          .insert(communitySnapshots)
          .values({ id: randomUUID(), tenantId, accountId, rootId: root.rootId, ...changes })
          .onConflictDoNothing({
            target: [
              communitySnapshots.tenantId,
              communitySnapshots.accountId,
              communitySnapshots.rootId,
            ],
          })
          .returning(returned)
      : database
          .update(communitySnapshots)
          .set({ ...changes, updatedAt: sql`now()` })
          .where(and(byRoot(root), eq(communitySnapshots.generation, expectedGeneration)))
          .returning(returned));
    this.binding(scope, root);
    return rows.length === 1;
  }

  private binding(scope: TransactionScope, { account }: CommunityRootBinding) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (binding.tenantId !== account.tenantId) throw new DatabaseUnavailableError();
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: account.accountId,
      mode: 'shared',
    });
    return binding;
  }
}

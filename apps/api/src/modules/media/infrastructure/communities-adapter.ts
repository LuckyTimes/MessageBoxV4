import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { and, eq, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CommunitySnapshots,
  type ScopedCommunitySnapshots,
  type StoredSnapshot,
} from '../application/community-ports.js';
import { maxCommunityChildren, type CommunityRootBinding } from '../domain/communities.js';
import { communitySnapshots } from './persistence/communities.table.js';

const nativeSource = z.object({
  runtimeEpoch: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/u),
  observationRevision: z.int().positive(),
});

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

function snapshotChanges(snapshot: StoredSnapshot) {
  const { account, rootId, rootRevision } = snapshot.root;
  const { provider, accountGeneration, configVersion, resourceRevision } = account;
  if (
    ![accountGeneration, configVersion, resourceRevision, rootRevision].every(isCounter) ||
    resourceRevision < 1
  )
    throw new DatabaseUnavailableError();

  const source = nativeSource.optional().safeParse(snapshot.provenance);
  if (!source.success || (source.data && provider !== 'whatsapp'))
    throw new DatabaseUnavailableError();

  return {
    provider,
    nativeRevision: source.data?.observationRevision ?? null,
    runtimeEpoch: source.data?.runtimeEpoch ?? null,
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

function restore(row: typeof communitySnapshots.$inferSelect): StoredSnapshot {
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
    ...(row.nativeRevision !== null && row.runtimeEpoch !== null
      ? { provenance: { observationRevision: row.nativeRevision, runtimeEpoch: row.runtimeEpoch } }
      : {}),
    generation: row.generation,
    title: row.title,
    children: checkedChildren(row.rootId, row.children),
  };
}

type Publication = Parameters<CommunitySnapshots['publish']>[1];

type SnapshotFields = Pick<
  typeof communitySnapshots.$inferSelect,
  keyof ReturnType<typeof snapshotChanges>
>;
const bindingRevisions = ['resourceRevision', 'configVersion', 'rootRevision'] as const;

function compareRepeatedTree(current: SnapshotFields, proposed: SnapshotFields) {
  if (current.title !== proposed.title || !isDeepStrictEqual(current.children, proposed.children))
    return 'stale';
  return bindingRevisions.every((key) => proposed[key] === current[key]) ? 'replay' : 'replace';
}

function nativeAction(current: SnapshotFields, proposed: SnapshotFields) {
  if (current.nativeRevision === null) return 'replace';
  if (proposed.nativeRevision === null || proposed.accountGeneration < current.accountGeneration)
    return 'stale';
  if (proposed.accountGeneration > current.accountGeneration) return 'replace';
  if (bindingRevisions.some((key) => proposed[key] < current[key])) return 'stale';
  if (proposed.runtimeEpoch !== current.runtimeEpoch) return 'replace';
  if (proposed.nativeRevision !== current.nativeRevision)
    return proposed.nativeRevision > current.nativeRevision ? 'replace' : 'stale';
  return compareRepeatedTree(current, proposed);
}

function checkGeneration(expectedGeneration: number, snapshot: StoredSnapshot): void {
  const { generation } = snapshot;
  const next = expectedGeneration + 1;
  const proposed = snapshot.provenance ? Math.min(next, Number.MAX_SAFE_INTEGER) : next;
  if (
    !isCounter(expectedGeneration) ||
    !Number.isSafeInteger(generation) ||
    generation !== proposed
  )
    throw new DatabaseUnavailableError();
}

export class PostgresCommunitySnapshots
  extends CommunitySnapshots
  implements ScopedCommunitySnapshots
{
  constructor(
    private readonly database: TenantDatabase,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }

  async forMember(
    scope: TransactionScope,
    account: CommunityRootBinding['account'],
    memberId: string,
  ): Promise<readonly StoredSnapshot[]> {
    const database = this.database.resolve(scope, this.binding(scope, { account }));
    const rows = await database
      .select()
      .from(communitySnapshots)
      .where(
        and(
          eq(communitySnapshots.tenantId, account.tenantId),
          eq(communitySnapshots.accountId, account.accountId),
          eq(communitySnapshots.accountGeneration, account.accountGeneration),
          or(
            eq(communitySnapshots.rootId, memberId),
            sql`${communitySnapshots.children} @> ${JSON.stringify([{ id: memberId }])}::jsonb`,
          ),
        ),
      )
      .limit(2);
    this.binding(scope, { account });
    return rows.map(restore);
  }

  override async latest(
    scope: TransactionScope,
    root: CommunityRootBinding,
  ): Promise<StoredSnapshot | null> {
    const database = this.database.resolve(scope, this.binding(scope, root));
    const [row] = await database.select().from(communitySnapshots).where(byRoot(root));
    this.binding(scope, root);
    return row ? restore(row) : null;
  }

  override async publish(scope: TransactionScope, publication: Publication): Promise<boolean> {
    const { expectedGeneration, snapshot } = publication;
    const { root, generation } = snapshot;
    const database = this.database.resolve(scope, this.binding(scope, root));
    checkGeneration(expectedGeneration, snapshot);
    const changes = snapshotChanges(snapshot);
    const target = byRoot(root);
    const { tenantId, accountId } = root.account;
    const returned = { generation: communitySnapshots.generation };
    if (expectedGeneration === 0) {
      const inserted = await database
        .insert(communitySnapshots)
        .values({ id: randomUUID(), tenantId, accountId, rootId: root.rootId, ...changes })
        .onConflictDoNothing({
          target: [
            communitySnapshots.tenantId,
            communitySnapshots.accountId,
            communitySnapshots.rootId,
          ],
        })
        .returning(returned);
      this.binding(scope, root);
      if (inserted.length || changes.nativeRevision === null) return inserted.length === 1;
    }
    // Serialize the source comparison and keep the committed generation stable until projection returns.
    const [row] = await database
      .select()
      .from(communitySnapshots)
      .where(target)
      .for('no key update');
    this.binding(scope, root);
    if (!row || row.generation < expectedGeneration) return false;
    const action = nativeAction(row, changes);
    if (action !== 'replace') return action === 'replay';
    if (row.generation !== expectedGeneration || generation <= expectedGeneration) return false;
    const updated = await database
      .update(communitySnapshots)
      .set({ ...changes, updatedAt: sql`now()` })
      .where(and(target, eq(communitySnapshots.generation, expectedGeneration)))
      .returning(returned);
    this.binding(scope, root);
    return updated.length === 1;
  }

  private binding(scope: TransactionScope, { account }: Pick<CommunityRootBinding, 'account'>) {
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

import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, getTableColumns, gt, lt, lte, or, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  StoryMetadataStore,
  storyAuthorLock,
  type StorySelection,
  type StorySelectionRecord,
} from '../../application/rich-content.js';
import {
  maxActiveStories,
  storyDisposition,
  type StoryAudience,
  type StoryChange,
  type StoryEntry,
  type StoryKey,
  type StoryRecord,
  type StoryDisposition,
} from '../../domain/rich-content.js';
import type { StoryPageMetadataStore } from '../../application/story-page.js';
import { storyMetadata } from './rich-content.table.js';

// The application clock ticks in whole milliseconds. Select its first closed tick in SQL.
const expiresAtMs = sql<
  number | null
>`ceil(extract(epoch from ${storyMetadata.expiresAt}) * 1000)::double precision`;
const storedMetadata = { ...getTableColumns(storyMetadata), expiresAt: expiresAtMs };
type Row = Omit<typeof storyMetadata.$inferSelect, 'expiresAt'> & { expiresAt: number | null };
type Target = Pick<StoryAudience, 'tenantId' | 'accountId' | 'authorId'>;
const publicMetadata = {
  id: storyMetadata.id,
  tenantId: storyMetadata.tenantId,
  accountId: storyMetadata.accountId,
  authorId: storyMetadata.authorId,
  accountGeneration: storyMetadata.accountGeneration,
  kind: storyMetadata.kind,
  body: storyMetadata.body,
  publishedAt: storyMetadata.publishedAt,
  providerExpiresAt: storyMetadata.providerExpiresAt,
  expiresAt: expiresAtMs,
};
const publishedKey = sql<string>`to_char(${storyMetadata.publishedAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
type MetadataRow = Pick<Row, keyof typeof publicMetadata>;

function byAuthor({ tenantId, accountId, authorId }: Target) {
  return and(
    eq(storyMetadata.tenantId, tenantId),
    eq(storyMetadata.accountId, accountId),
    eq(storyMetadata.authorId, authorId),
  );
}

function storyKey(key: StoryKey) {
  return and(byAuthor(key), eq(storyMetadata.externalStoryId, key.externalStoryId));
}

function activeStories({
  audience,
  at,
  storyId,
}: Pick<StorySelection, 'audience' | 'at' | 'storyId'>) {
  const now = new Date(at);
  return and(
    byAuthor(audience),
    eq(storyMetadata.accountGeneration, audience.accountGeneration),
    sql`${storyMetadata.state} = 'published'`,
    lte(storyMetadata.publishedAt, now),
    gt(storyMetadata.expiresAt, now),
    storyId === null ? undefined : eq(storyMetadata.id, storyId),
  );
}

function lifetime(row: MetadataRow): StoryRecord['lifetime'] {
  if (!row.publishedAt || !row.providerExpiresAt || row.expiresAt === null)
    throw new DatabaseUnavailableError();
  return {
    publishedAt: row.publishedAt.getTime(),
    providerExpiresAt: row.providerExpiresAt.getTime(),
    expiresAt: row.expiresAt,
  };
}

function publication(row: MetadataRow): StoryRecord {
  const { id, tenantId, accountId, authorId, accountGeneration, kind, body } = row;
  if (accountGeneration === null || kind === null) throw new DatabaseUnavailableError();
  const content = kind === 'text' ? textContent(body) : { kind, caption: body };
  return {
    id,
    audience: { tenantId, accountId, authorId, accountGeneration },
    lifetime: lifetime(row),
    content,
  };
}

function pendingMedia({ mediaId, mediaMime, mediaSize, mediaRetryAt }: Row) {
  if (mediaId === null || mediaMime === null || mediaSize === null)
    throw new DatabaseUnavailableError();
  return {
    mediaId,
    mime: mediaMime,
    size: mediaSize,
    retryAt: mediaRetryAt?.getTime() ?? null,
  };
}

function textContent(body: string | null) {
  if (body === null) throw new DatabaseUnavailableError();
  return { kind: 'text', text: body } as const;
}

function restore(row: Row | undefined): StoryEntry | null {
  if (!row) return null;
  switch (row.state) {
    case 'published':
      return {
        state: row.state,
        story: {
          ...publication(row),
          ...(row.mediaId === null ? {} : { media: pendingMedia(row) }),
        },
      };
    case 'expired':
      return { state: row.state, lifetime: lifetime(row) };
    case 'protected':
    case 'revoked':
      return { state: row.state };
  }
}

function dates(value: StoryRecord['lifetime']) {
  return {
    publishedAt: new Date(value.publishedAt),
    providerExpiresAt: new Date(value.providerExpiresAt),
    expiresAt: new Date(value.expiresAt),
  };
}

function mediaColumns(media: StoryRecord['media']) {
  const retryAt = media?.retryAt ?? null;
  return {
    mediaId: media?.mediaId ?? null,
    mediaMime: media?.mime ?? null,
    mediaSize: media?.size ?? null,
    mediaRetryAt: retryAt === null ? null : new Date(retryAt),
  };
}

function changes(entry: StoryEntry, existing: boolean) {
  const descriptor = mediaColumns(entry.state === 'published' ? entry.story.media : undefined);
  if (entry.state === 'published') {
    const { story } = entry;
    const { content } = story;
    return {
      ...descriptor,
      state: entry.state,
      accountGeneration: story.audience.accountGeneration,
      ...dates(story.lifetime),
      kind: content.kind,
      body: content.kind === 'text' ? content.text : content.caption,
    };
  }
  return {
    ...descriptor,
    state: entry.state,
    // Existing rows already carry the exact PostgreSQL timestamps, including V3 microseconds.
    ...(!existing && entry.state === 'expired' ? dates(entry.lifetime) : {}),
    accountGeneration: null,
    kind: null,
    body: null,
  };
}

@Injectable()
export class PostgresStoryMetadataStore
  extends StoryMetadataStore
  implements StoryPageMetadataStore
{
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }

  override async selectActive(
    scope: TransactionScope,
    selection: StorySelection,
  ): Promise<readonly StoryRecord[]> {
    return (await this.selectRows(scope, selection)).map(publication);
  }

  async selectPage(
    scope: TransactionScope,
    selection: StorySelection,
  ): Promise<readonly StorySelectionRecord[]> {
    const rows = await this.selectRows(scope, selection);
    return rows.map((row) => ({ ...publication(row), publishedKey: row.publishedKey }));
  }

  private selectRows(
    scope: TransactionScope,
    { audience, at, storyId, limit, before }: StorySelection,
  ) {
    const db = this.connection(scope, audience, 'shared');
    if (!Number.isInteger(limit) || limit < 1 || limit > maxActiveStories)
      throw new DatabaseUnavailableError();
    return db
      .select({ ...publicMetadata, publishedKey })
      .from(storyMetadata)
      .where(
        and(
          activeStories({ audience, at, storyId }),
          before
            ? or(
                sql`${storyMetadata.publishedAt} < ${before.publishedAt}::timestamptz`,
                and(
                  sql`${storyMetadata.publishedAt} = ${before.publishedAt}::timestamptz`,
                  lt(storyMetadata.id, before.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(storyMetadata.publishedAt), desc(storyMetadata.id))
      .limit(limit);
  }

  async findActiveMedia(
    scope: TransactionScope,
    selection: Readonly<{ audience: StoryAudience; storyId: string; at: number }>,
  ): Promise<StoryRecord | null> {
    const db = this.connection(scope, selection.audience, 'shared');
    const [row] = await db
      .select(storedMetadata)
      .from(storyMetadata)
      .where(activeStories(selection));
    if (row?.mediaId === undefined || row.mediaId === null) return null;
    return { ...publication(row), media: pendingMedia(row) };
  }

  override async apply(
    scope: TransactionScope,
    key: StoryKey,
    decide: (current: StoryEntry | null) => StoryChange,
  ): Promise<StoryDisposition> {
    const db = this.connection(scope, key, 'exclusive');
    const predicate = storyKey(key);
    const [row] = await db.select(storedMetadata).from(storyMetadata).where(predicate);
    const current = restore(row);
    const result = decide(current);
    const { replacement } = result;
    if (replacement) {
      const values = changes(replacement, row !== undefined);
      if (row) {
        await db
          .update(storyMetadata)
          .set({ ...values, updatedAt: sql`now()` })
          .where(predicate);
      } else {
        const id = replacement.state === 'published' ? replacement.story.id : randomUUID();
        await db.insert(storyMetadata).values({ id, ...key, ...values });
      }
    }
    return storyDisposition(result, current);
  }

  override async findForReadback(
    scope: TransactionScope,
    key: StoryKey,
  ): Promise<(StoryEntry & { readonly persistedId?: string }) | null> {
    const db = this.connection(scope, key, 'shared');
    const [row] = await db.select(storedMetadata).from(storyMetadata).where(storyKey(key));
    const entry = restore(row);
    return row && entry ? { ...entry, persistedId: row.id } : null;
  }

  private connection(scope: TransactionScope, target: Target, mode: 'shared' | 'exclusive') {
    const { tenantId, accountId } = target;
    if (tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    const binding = this.transactions.assertActive(scope, storyAuthorLock(target, mode));
    return this.database.resolve(scope, binding);
  }
}

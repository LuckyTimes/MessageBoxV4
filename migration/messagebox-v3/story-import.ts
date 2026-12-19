import { readFile } from 'node:fs/promises';
import type { ClientBase } from 'pg';
import {
  prepareStoryUpdate,
  storyAudience,
} from '../../apps/api/src/modules/media/domain/rich-content.js';
import type {
  StoryAccount,
  StoryContent,
  StoryMediaDescriptor,
  StoryRecord,
} from '../../apps/api/src/modules/media/domain/rich-content.js';

interface SourceMedia {
  remote_media_id: string;
  size: string;
  mime_type: string;
  path: string;
  status: 'available' | 'transferring';
  attempted_at: string | null;
}

interface Story {
  record_type: 'story';
  source_story_id: string;
  company_id: string;
  account_id: string;
  facts: {
    external_id: string;
    author_id: string;
    author_ids: unknown;
    author_ids_valid: boolean;
    created_at: string;
    published_at: string | null;
    expires_at: string;
    revoked: boolean;
    state_at_cutoff: 'active' | 'expired' | 'revoked' | 'unresolved';
    kind: StoryContent['kind'] | null;
    text: string | null;
    media: SourceMedia | null;
  };
}
interface Cleanup {
  record_type: 'cleanup';
  source_key: string;
  source_story_id: string | null;
  company_id: string | null;
  account_id: string | null;
  facts: { created_at: string };
}

async function tenant(db: ClientBase, id: string | null) {
  await db.query("SELECT set_config('messagebox.tenant_id', $1, true)", [id ?? '']);
}

async function accountFor(db: ClientBase, row: Story): Promise<StoryAccount> {
  const { rows } = await db.query<{ generation: string; config: string; revision: string }>(
    `SELECT account_generation AS generation, config_version AS config, resource_revision AS revision
       FROM connections.accounts WHERE tenant_id=$1 AND id=$2 AND provider='whatsapp'`,
    [row.company_id, row.account_id],
  );
  const account = rows[0];
  if (!account) throw new Error('Story source account has no matching WhatsApp tenant binding');
  return {
    tenantId: row.company_id,
    accountId: row.account_id,
    provider: 'whatsapp',
    accountGeneration: Number(account.generation),
    configVersion: Number(account.config),
    resourceRevision: Number(account.revision),
  };
}

async function authorFor(db: ClientBase, row: Story): Promise<string | null> {
  const aliases = row.facts.author_ids;
  if (
    !row.facts.author_ids_valid ||
    !Array.isArray(aliases) ||
    !aliases.every(
      (alias: unknown) =>
        typeof alias === 'string' && /^[0-9]+@(?:s\.whatsapp\.net|lid)$/u.test(alias),
    )
  )
    return null;
  const { rows } = await db.query<{ id: string }>(
    `SELECT DISTINCT c.subject_id AS id FROM messaging.conversations c
       JOIN messaging.subjects s ON (s.tenant_id,s.id)=(c.tenant_id,c.subject_id)
      WHERE c.tenant_id=$1 AND c.account_id=$2 AND c.kind='direct' AND s.archived_at IS NULL
        AND c.external_id=ANY($3::text[]) AND c.identity->>'messenger'='whatsapp'
        AND c.identity->>'external_peer_id'=ANY($3::text[]) LIMIT 2`,
    [row.company_id, row.account_id, aliases],
  );
  return rows.length === 1 ? (rows[0]?.id ?? null) : null;
}

function sourceContent(facts: Story['facts']): StoryContent | null {
  switch (facts.kind) {
    case 'text':
      return facts.text === null ? null : { kind: 'text', text: facts.text };
    case 'image':
    case 'video':
      return { kind: facts.kind, caption: facts.text };
    case null:
      return null;
  }
}

function firstClosedTick(expiresAt: string) {
  // The projection emits six UTC fraction digits. Keep a positive sub-millisecond TTL
  // representable for Media validation; writeMetadata persists both original timestamps.
  const microsecondRemainder = Number(expiresAt.slice(-4, -1));
  return Date.parse(expiresAt) + (microsecondRemainder > 0 ? 1 : 0);
}

function publication(row: Story, account: StoryAccount, author: string) {
  const f = row.facts;
  if (f.published_at === null) return null;
  const content = sourceContent(f);
  if (!content) return null;
  const stored = f.media;
  // A transfer attempt is not evidence that the remote bytes are ready for a live read.
  const media: StoryMediaDescriptor | undefined =
    stored?.status === 'available'
      ? {
          mediaId: stored.remote_media_id,
          size: Number(stored.size),
          mime: stored.mime_type,
          retryAt: null,
        }
      : undefined;
  const event = {
    action: 'publish',
    privacy: 'plain',
    content,
    publishedAt: Date.parse(f.published_at),
    providerExpiresAt: firstClosedTick(f.expires_at),
  } as const;
  const result = prepareStoryUpdate(row.source_story_id, storyAudience(account, author), {
    account,
    direction: 'incoming',
    capability: 'supported',
    event,
    ...(media ? { media } : {}),
  });
  return result.status === 'ready' && result.update.state === 'published'
    ? result.update.story
    : null;
}

async function priorStory(db: ClientBase, row: Story) {
  const { rows } = await db.query<{ same: boolean }>(
    `SELECT account_id=$3 AND (source_facts - 'state_at_cutoff')=($4::jsonb - 'state_at_cutoff') AS same
       FROM media.story_import_receipts WHERE tenant_id=$2 AND story_id=$1`,
    [row.source_story_id, row.company_id, row.account_id, row.facts],
  );
  if (rows[0] && !rows[0].same)
    throw new Error('Story snapshot conflicts with its existing source receipt');
  return rows.length === 1;
}

function admission(row: Story, account: StoryAccount, author: string | null) {
  if (author === null) return null;
  switch (row.facts.state_at_cutoff) {
    case 'unresolved':
      return null;
    case 'revoked':
    case 'expired':
      return { author, state: row.facts.state_at_cutoff, live: null };
    case 'active': {
      const live = publication(row, account, author);
      return live ? { author, state: 'published' as const, live } : null;
    }
  }
}

function payload(live: StoryRecord | null, text: string | null) {
  if (!live) return [null, null, null, null, null];
  const media = live.media;
  return [
    live.content.kind,
    text,
    media?.mediaId ?? null,
    media?.mime ?? null,
    media?.size ?? null,
  ];
}

async function importStory(db: ClientBase, row: Story) {
  await tenant(db, row.company_id);
  if (await priorStory(db, row)) return;
  const account = await accountFor(db, row);
  const target = admission(row, account, await authorFor(db, row));
  const f = row.facts;
  await db.query(
    `INSERT INTO media.story_import_receipts
       (story_id,tenant_id,account_id,author_id,source_facts,media_path,media_attempted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      row.source_story_id,
      row.company_id,
      row.account_id,
      target?.author ?? null,
      f,
      f.media?.path ?? null,
      f.media?.attempted_at ?? null,
    ],
  );
  if (target) await writeMetadata(db, row, target);
}

async function writeMetadata(
  db: ClientBase,
  row: Story,
  target: NonNullable<ReturnType<typeof admission>>,
) {
  const f = row.facts;
  // Pass the original timestamps to PostgreSQL to retain the source microseconds.
  await db.query(
    `INSERT INTO media.story_metadata
       (id,tenant_id,account_id,author_id,external_story_id,state,account_generation,published_at,
        provider_expires_at,expires_at,kind,body,media_id,media_mime,media_size,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,$10,$11,$12,$13,$14,$15)`,
    [
      row.source_story_id,
      row.company_id,
      row.account_id,
      target.author,
      f.external_id,
      target.state,
      target.live?.audience.accountGeneration ?? null,
      f.published_at,
      f.expires_at,
      ...payload(target.live, f.text),
      f.created_at,
    ],
  );
}

async function importCleanup(db: ClientBase, row: Cleanup) {
  await tenant(db, row.company_id);
  const values = [
    row.source_key,
    row.company_id,
    row.account_id,
    row.source_story_id,
    row.facts.created_at,
  ];
  const { rows } = await db.query<{ same: boolean }>(
    `SELECT (tenant_id,account_id,story_id,created_at) IS NOT DISTINCT FROM
            ($2::uuid,$3::uuid,$4::uuid,$5::timestamptz) AS same
       FROM media.story_cleanup_jobs WHERE path=$1`,
    values,
  );
  if (rows[0] && !rows[0].same)
    throw new Error('Cleanup path conflicts with its existing source receipt');
  if (rows.length === 0)
    await db.query(
      `INSERT INTO media.story_cleanup_jobs (path,tenant_id,account_id,story_id,created_at,state)
       VALUES ($1,$2,$3,$4,$5,CASE WHEN $4::uuid IS NULL THEN 'quarantined' ELSE 'pending' END)`,
      values,
    );
}

// Use dedicated connections. The source SELECT is one MVCC snapshot and this operation owns the target transaction.
export async function importStorySnapshot(
  source: ClientBase,
  target: ClientBase,
  cutoff: string,
): Promise<void> {
  if (!/(?:Z|[+-]\d{2}:\d{2})$/iu.test(cutoff) || !Number.isFinite(Date.parse(cutoff)))
    throw new Error('Story snapshot cutoff is required');
  const projection = await readFile(new URL('./story-projection.sql', import.meta.url), 'utf8');
  const { rows } = await source.query<Story | Cleanup>(projection, [cutoff]);
  await target.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
  try {
    const { rows: roles } = await target.query<{ admitted: boolean }>(
      `SELECT current_user='mb4_migrator' AND NOT rolsuper AND NOT rolbypassrls AS admitted
       FROM pg_roles WHERE rolname=current_user`,
    );
    if (!roles[0]?.admitted) throw new Error('Story import requires the offline migration role');
    for (const row of rows) if (row.record_type === 'story') await importStory(target, row);
    for (const row of rows) if (row.record_type === 'cleanup') await importCleanup(target, row);
    await target.query('COMMIT');
  } catch (error) {
    await target.query('ROLLBACK');
    throw error;
  }
}

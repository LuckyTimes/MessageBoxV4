import type { StoryRecord } from '../domain/rich-content.js';

export type AuthorMetadata = Readonly<{ id: string; display_name: string | null }>;
export type StoryMetadata = Readonly<{ id: string; published_at: string; expires_at: string }> &
  (
    | Readonly<{ kind: 'text'; text: string }>
    | Readonly<{ kind: 'image' | 'video'; caption: string | null; media_status: 'metadata_only' }>
  );
export function projectStory(record: StoryRecord): StoryMetadata {
  const { content, lifetime } = record;
  const fields = {
    id: record.id,
    published_at: new Date(lifetime.publishedAt).toISOString(),
    expires_at: new Date(lifetime.expiresAt).toISOString(),
  };
  return content.kind === 'text'
    ? { ...fields, kind: 'text', text: content.text }
    : { ...fields, kind: content.kind, caption: content.caption, media_status: 'metadata_only' };
}

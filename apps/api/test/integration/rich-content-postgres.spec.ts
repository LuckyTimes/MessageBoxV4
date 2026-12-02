import { describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { bindingB, tenantA } from '../fixtures/database.js';
import {
  storyPostgresFixture,
  storyMessagingCounters,
  author,
  hour,
  published,
  revoke,
  start,
  target,
} from '../fixtures/rich-content-postgres.js';
import { ApplyStoryEvent } from '../../src/modules/media/application/story-ingress.js';
import { ReadStoryMetadata } from '../../src/modules/media/application/rich-content.js';
import { PostgresRichContentAuthority } from '../../src/modules/media/infrastructure/rich-content-adapter.js';
import { PostgresStoryMetadataStore } from '../../src/modules/media/infrastructure/persistence/drizzle-story-metadata.repository.js';

describe.runIf(process.env['MB4_STORY_PG'] === 'admitted')(
  'Media story resources on PostgreSQL',
  () => {
    const f = storyPostgresFixture();
    const { local, other, localRead, payload, authorize, requestFor, send } = f;

    it('commits exactly one publication under concurrent replay with its original identity and TTL', async () => {
      const results = await Promise.all([send(payload('duplicate')), send(payload('duplicate'))]);
      expect(results.map(({ status }) => status).sort()).toEqual(['created', 'replayed']);
      const list = await f.runtime.reader.execute(localRead);
      expect(list).toMatchObject({
        status: 'complete',
        stories: [{ expires_at: new Date(start + 24 * hour).toISOString() }],
      });
      const [story] = list.status === 'complete' ? list.stories : [];
      if (!story) throw new Error('Expected an active story');
      expect(
        await f.runtime.reader.execute({ ...localRead, operation: 'open', storyId: story.id }),
      ).toMatchObject({ status: 'available', story });
      const changed = { ...published, providerExpiresAt: start + 72 * hour };
      expect(await send(payload('duplicate', changed))).toEqual({ status: 'conflict' });
      expect(await f.runtime.reader.execute(localRead)).toEqual(list);
    });

    it('keeps terminal-first revocation and protection across account generation and runtime restart', async () => {
      expect(await send(payload('terminal-first', revoke))).toEqual({ status: 'revoked' });
      const protectedEvent = { ...published, privacy: 'protected' } as const;
      expect(await send(payload('protected-first', protectedEvent))).toEqual({
        status: 'protected',
      });
      const restarted = new ApplyStoryEvent(
        new PostgresRichContentAuthority(f.runtime.db.runner, f.source),
        new PostgresStoryMetadataStore(f.runtime.db.database, f.runtime.db.runner),
        () => f.clock.now,
      );
      for (const externalId of ['terminal-first', 'protected-first']) {
        const late = payload(externalId, published, { ...local, accountGeneration: 8 });
        const result = await restarted.execute(f.source.issue(late));
        expect(result.status).toBe(externalId === 'terminal-first' ? 'revoked' : 'protected');
      }
      const { rows } = await f.runtime.db.admin.query(
        'SELECT state, body FROM media.story_metadata ORDER BY state',
      );
      expect(rows).toEqual([
        { state: 'protected', body: null },
        { state: 'revoked', body: null },
      ]);
      expect(await f.runtime.reader.execute(localRead)).toMatchObject({
        status: 'complete',
        stories: [],
      });
    });

    it('hides an expired row at the original boundary and retains a scrubbed expiry tombstone on replay', async () => {
      const event = { ...published, providerExpiresAt: start + 2 * hour };
      await send(payload('expiry', event));
      f.clock.now = start + 2 * hour;
      expect(await f.runtime.reader.execute(localRead)).toMatchObject({
        status: 'complete',
        stories: [],
      });
      const renewed = {
        ...published,
        publishedAt: f.clock.now,
        providerExpiresAt: f.clock.now + 2 * hour,
      };
      expect(await send(payload('expiry', renewed))).toEqual({ status: 'expired' });
      expect(await send(payload('expiry', renewed))).toEqual({ status: 'expired' });
      const { rows } = await f.runtime.db.admin.query(
        'SELECT state, published_at, expires_at, body FROM media.story_metadata',
      );
      expect(rows).toEqual([
        {
          state: 'expired',
          published_at: new Date(start),
          expires_at: new Date(f.clock.now),
          body: null,
        },
      ]);
    });

    it('filters active rows by tenant, account, author and current generation before projecting', async () => {
      const secret = { ...published, content: { kind: 'text', text: 'foreign' } } as const;
      await send(payload('same-id'));
      await send(payload('same-id', secret, other));
      const mismatched = { ...local, accountId: '00000000-0000-4000-8000-000000000005' };
      await send(payload('other-account', secret, mismatched));
      expect(await f.runtime.reader.execute(localRead)).toMatchObject({
        status: 'complete',
        stories: [{ text: published.content.text }],
      });
      const foreign = await f.runtime.db.runner.run(requestFor(other, 'shared'), (scope) =>
        f.runtime.store.selectActive(scope, {
          audience: { ...other, authorId: author.id },
          storyId: null,
          at: f.clock.now,
          limit: 100,
        }),
      );
      expect(foreign).toHaveLength(1);
      const id = foreign[0]?.id ?? '';
      expect(
        await f.runtime.reader.execute({ ...localRead, operation: 'open', storyId: id }),
      ).toEqual({
        status: 'denied',
      });
      expect(
        await f.runtime.reader.execute({ ...localRead, participantId: target.subjectId }),
      ).toEqual({
        status: 'denied',
      });
      f.source.current = authorize({ ...local, accountGeneration: 8 });
      expect(await f.runtime.reader.execute(localRead)).toMatchObject({
        status: 'complete',
        stories: [],
      });
    });

    it('denies fabricated proof, mismatched principal and scope, and a missing owner source', async () => {
      expect(await f.runtime.writer.execute({ ...payload('forged') })).toEqual({
        status: 'denied',
      });
      expect(await f.runtime.reader.execute({ ...localRead, proof: {} })).toEqual({
        status: 'denied',
      });
      f.source.current = { ...authorize(), actorId: bindingB.actorId };
      expect(await f.runtime.reader.execute(localRead)).toEqual({ status: 'denied' });
      f.source.current = { ...authorize(), restrictedSubjectId: target.conversationId };
      expect(await f.runtime.reader.execute(localRead)).toEqual({ status: 'denied' });
      const unbound = new PostgresRichContentAuthority(f.runtime.db.runner);
      expect(await new ApplyStoryEvent(unbound, f.runtime.store, Date.now).execute({})).toEqual({
        status: 'denied',
      });
      expect(
        await new ReadStoryMetadata(unbound, f.runtime.store, Date.now).execute(localRead),
      ).toEqual({
        status: 'denied',
      });
    });

    it('shares the caller transaction and rolls back when the inbox participant fails', async () => {
      const event = payload('same-transaction');
      const proof = f.source.issue(event);
      const failure = new Error('synthetic participant failure');
      await expect(
        f.runtime.db.runner.run(requestFor(local, 'exclusive'), async (scope) => {
          expect(await f.runtime.writer.applyInScope(scope, proof)).toEqual({ status: 'created' });
          throw failure;
        }),
      ).rejects.toThrow(failure);
      expect(await send(event)).toEqual({ status: 'created' });
    });

    it('requires an actual exclusive author transaction lock and SELECT is isolated by row policy', async () => {
      const event = payload('fence');
      const proof = f.source.issue(event);
      await expect(
        f.runtime.db.runner.run(requestFor(local, 'shared'), (scope) =>
          f.runtime.writer.applyInScope(scope, proof),
        ),
      ).rejects.toThrow('Database is unavailable');
      await send(event);
      const results = await f.runtime.db.runner.run(requestFor(other, 'shared'), async (scope) => {
        const runtime = f.runtime.db.database.resolve(scope, bindingB);
        return runtime.execute(
          sql`SELECT id FROM media.story_metadata WHERE tenant_id = ${tenantA}`,
        );
      });
      expect(results.rows).toEqual([]);
      expect(
        await f.runtime.db.admin.query(
          "SELECT relforcerowsecurity, has_table_privilege('mb4_runtime', oid, 'DELETE') AS can_delete FROM pg_class WHERE oid = 'media.story_metadata'::regclass",
        ),
      ).toMatchObject({ rows: [{ relforcerowsecurity: true, can_delete: false }] });
    });

    it('keeps the committed media job private and stops returning it at the exact expiry', async () => {
      const image = { ...published, content: { kind: 'image', caption: 'Фото' } } as const;
      const request = {
        ...payload('with-media', image),
        media: {
          mediaId: 'fixture-private-locator',
          mime: 'image/png',
          size: 23,
          retryAt: start + 3 * hour,
        },
      };
      const before = await storyMessagingCounters(f.runtime.db);
      const proof = f.source.issue(request);
      const fresh = requestFor(local, 'exclusive');
      const readback = (candidate: unknown) =>
        f.runtime.db.runner.run(fresh, (scope) =>
          f.runtime.writer.describeInScope(scope, candidate),
        );
      expect(await readback(proof)).toEqual({
        status: 'denied',
      });
      const created = await f.runtime.db.runner.run(fresh, (scope) =>
        f.runtime.writer.applyInScope(scope, proof),
      );
      expect(created).toMatchObject({
        status: 'created',
        media: { mediaId: request.media.mediaId },
      });
      if (!('media' in created) || !created.media) throw new Error('Missing durable media');
      expect(await readback(proof)).toEqual({
        status: 'replayed',
        media: created.media,
      });
      const changed = f.source.issue({
        ...request,
        media: { ...request.media, mediaId: 'other-locator' },
      });
      expect(await readback(changed)).toEqual({ status: 'conflict' });
      const list = await f.runtime.reader.execute(localRead);
      expect(list).toMatchObject({
        status: 'complete',
        stories: [{ id: created.media.durableJobId, media_status: 'metadata_only' }],
      });
      expect(JSON.stringify(list)).not.toContain(request.media.mediaId);
      f.clock.now = start + 24 * hour;
      expect(await readback(proof)).toEqual({ status: 'expired' });
      expect(await readback(changed)).toEqual({ status: 'conflict' });
      expect(await f.runtime.reader.execute(localRead)).toMatchObject({
        status: 'complete',
        stories: [],
      });
      expect(
        await f.runtime.db.admin.query('SELECT state, media_id FROM media.story_metadata'),
      ).toMatchObject({ rows: [{ state: 'published', media_id: request.media.mediaId }] });
      expect(await send(payload('with-media', revoke))).toEqual({ status: 'revoked' });
      expect(await readback(proof)).toEqual({
        status: 'revoked',
      });
      expect(
        await f.runtime.db.admin.query(
          'SELECT state, media_id, media_mime, media_retry_at FROM media.story_metadata',
        ),
      ).toMatchObject({
        rows: [{ state: 'revoked', media_id: null, media_mime: null, media_retry_at: null }],
      });
      expect(await storyMessagingCounters(f.runtime.db)).toEqual(before);
    });

    it('rejects unsupported MIME, size, wrong content and overlong opaque identifiers', async () => {
      const image = { ...published, content: { kind: 'image', caption: null } } as const;
      const media = { mediaId: 'locator', mime: 'image/png', size: 23, retryAt: null };
      for (const input of [
        { ...payload('bad-mime', image), media: { ...media, mime: 'image/svg+xml' } },
        { ...payload('large-media', image), media: { ...media, size: 52_428_801 } },
        { ...payload('unexpected-media'), media },
      ]) {
        expect(await send(input)).toEqual({ status: 'unsupported' });
      }
      expect(await send(payload('я'.repeat(513)))).toEqual({ status: 'denied' });
      expect(await f.runtime.reader.execute(localRead)).toMatchObject({
        status: 'complete',
        stories: [],
      });
    });

    it('bounds an ordered active list in PostgreSQL', async () => {
      await f.runtime.db.runner.run(requestFor(local, 'exclusive'), async (scope) => {
        for (let offset = 0; offset < 101; offset += 1) {
          const event = {
            ...published,
            publishedAt: start + offset,
            content: { kind: 'text', text: String(offset) },
          } as const;
          const result = await f.runtime.writer.applyInScope(
            scope,
            f.source.issue(payload(String(offset), event)),
          );
          expect(result.status).toBe('created');
        }
      });
      const list = await f.runtime.reader.execute(localRead);
      if (list.status !== 'complete') throw new Error('Expected a complete scoped list');
      expect(list.stories).toHaveLength(100);
      expect(list.stories[0]).toMatchObject({ text: '100' });
      expect(list.stories[99]).toMatchObject({ text: '1' });
    });
  },
);

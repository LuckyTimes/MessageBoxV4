import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module.js';
import { ApplyStoryEvent } from '../../src/modules/media/application/story-ingress.js';
import { CheckAvatarAuthority } from '../../src/modules/media/application/avatar-authority.js';
import { ReadStoryMetadata } from '../../src/modules/media/application/rich-content.js';
import { describe, expect, it, vi } from 'vitest';
import { ReadStoryMedia } from '../../src/modules/media/application/story-media.js';
import { BoundedMediaDeliveryRepresentation } from '../../src/modules/media/infrastructure/media-delivery-adapter.js';
import { PostgresStoryMetadataStore } from '../../src/modules/media/infrastructure/persistence/drizzle-story-metadata.repository.js';
import { PostgresRichContentAuthority } from '../../src/modules/media/infrastructure/rich-content-adapter.js';
import {
  author,
  hour,
  published,
  revoke,
  start,
  storyMessagingCounters,
  storyPostgresFixture,
  target,
} from '../fixtures/rich-content-postgres.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPQadkLAAJNAW5vQiofAAAAAElFTkSuQmCC',
  'base64',
);
const image = {
  ...published,
  providerExpiresAt: start + 2 * hour,
  content: { kind: 'image', caption: 'Синтетическое вложение' },
} as const;
const descriptor = {
  mediaId: 'private-provider-reference',
  mime: 'image/png',
  size: png.byteLength,
  retryAt: null,
};

describe.runIf(process.env['MB4_STORY_PG'] === 'admitted')('Media story private bytes', () => {
  const f = storyPostgresFixture();
  const { localRead, payload, authorize, send } = f;

  async function setup(retryAt: number | null = null) {
    const source = new PostgresRichContentAuthority(f.runtime.db.runner, f.source);
    const store = new PostgresStoryMetadataStore(f.runtime.db.database, f.runtime.db.runner);
    const reader = new ReadStoryMedia(
      source,
      store,
      new BoundedMediaDeliveryRepresentation(),
      () => f.clock.now,
    );
    const proof = f.source.issue({
      ...payload('picture', image),
      media: { ...descriptor, retryAt },
    });
    const written = await f.runtime.db.runner.run(f.requestFor(f.local, 'exclusive'), (scope) =>
      f.runtime.writer.applyInScope(scope, proof),
    );
    if (!('media' in written) || !written.media) throw new Error('Missing story descriptor');
    const input = {
      request: { ...localRead, operation: 'open', storyId: written.media.durableJobId },
      read: vi.fn(() => Promise.resolve<Uint8Array | null>(Uint8Array.from(png))),
      range: undefined,
      signal: new AbortController().signal,
    } as const;
    return { reader, input };
  }

  it('selects the private descriptor after commit and prepares the shared byte range', async () => {
    const before = await storyMessagingCounters(f.runtime.db);
    const { reader, input } = await setup();
    const list = await f.runtime.reader.execute(localRead);
    expect(list).toMatchObject({
      status: 'complete',
      stories: [{ media_status: 'metadata_only' }],
    });
    expect(JSON.stringify(list)).not.toContain(descriptor.mediaId);
    expect(input.read).not.toHaveBeenCalled();

    const opened = await reader.open({ ...input, range: 'bytes=1-3' });
    expect(input.read).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ storyId: input.request.storyId, descriptor }),
      expect.any(AbortSignal),
    );
    expect(opened.content).toMatchObject({
      range: { status: 206, start: 1, length: 3, total: png.byteLength },
      mime: 'image/png',
      disposition: 'inline',
      content: { id: input.request.storyId, filename: 'story.png', bytes: Uint8Array.from(png) },
    });
    const write = vi.fn();
    await expect(opened.publish(write)).resolves.toBeUndefined();
    expect(write).toHaveBeenCalledTimes(1);
    expect(await storyMessagingCounters(f.runtime.db)).toEqual(before);
  });

  it('rejects unknown stories, forged authors and unsupported or foreign bindings before the byte read', async () => {
    const { reader, input } = await setup();
    await expect(
      reader.open({
        ...input,
        request: { ...input.request, storyId: target.subjectId },
      }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    await expect(
      reader.open({
        ...input,
        request: { ...input.request, participantId: target.subjectId },
      }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    f.source.current = { ...authorize(), capability: 'unknown' };
    await expect(reader.open(input)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    f.source.current = authorize(f.other);
    await expect(reader.open(input)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    expect(input.read).not.toHaveBeenCalled();
  });

  it.each(['revoke', 'expire'] as const)(
    'discards a late private fetch when the story is closed by %s',
    async (operation) => {
      const { reader, input } = await setup();
      const entered = Promise.withResolvers<true>();
      const bytes = Promise.withResolvers<Uint8Array>();
      const response = reader.open({
        ...input,
        read: () => {
          entered.resolve(true);
          return bytes.promise;
        },
      });
      const denial = expect(response).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
      await entered.promise;
      if (operation === 'revoke') {
        expect(await send(payload('picture', revoke))).toEqual({ status: 'revoked' });
      } else {
        f.clock.now = start + 2 * hour;
      }
      bytes.resolve(png);
      await denial;
      await expect(reader.open(input)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
      expect(input.read).not.toHaveBeenCalled();
    },
  );

  it('checks the exact story and ACL again on each publication', async () => {
    const { reader, input } = await setup();
    const opened = await reader.open(input);
    f.source.current = { ...authorize(), authorizationRevision: 'changed-by-transfer' };
    const write = vi.fn();
    await expect(opened.publish(write)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    f.source.current = authorize();
    f.clock.now = start + 2 * hour;
    await expect(opened.publish(write)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    expect(write).not.toHaveBeenCalled();
  });

  it('maps absent bytes to a private 404 and sanitizes provider and representation failures', async () => {
    const { reader, input } = await setup();
    await expect(
      reader.open({ ...input, read: () => Promise.resolve(null) }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE', kind: 'not_found' });
    await expect(
      reader.open({
        ...input,
        read: () => Promise.reject(new Error(descriptor.mediaId)),
      }),
    ).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
      kind: 'unavailable',
      message: 'Attachment storage is unavailable.',
    });
    await expect(
      reader.open({
        ...input,
        read: () => Promise.resolve(Buffer.alloc(png.byteLength)),
      }),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE', kind: 'unavailable' });
  });

  it('honors the durable retry time before dispatching an attachment read', async () => {
    const retryAt = f.clock.now + 1000;
    const { reader, input } = await setup(retryAt);

    await expect(reader.open(input)).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    expect(input.read).not.toHaveBeenCalled();
    f.clock.now = retryAt;
    await expect(reader.open(input)).resolves.toMatchObject({ content: { mime: 'image/png' } });
    expect(input.read).toHaveBeenCalledTimes(1);
  });

  it('cancels the private read while the provider still holds the response', async () => {
    const { reader, input } = await setup();
    const entered = Promise.withResolvers<AbortSignal>();
    const bytes = Promise.withResolvers<Uint8Array>();
    const abort = new AbortController();
    const read = reader.open({
      ...input,
      signal: abort.signal,
      read: (_target, signal) => {
        entered.resolve(signal);
        return bytes.promise;
      },
    });
    const denied = expect(read).rejects.toMatchObject({ name: 'AbortError' });
    const signal = await entered.promise;
    abort.abort();
    await denied;
    expect(signal.aborted).toBe(true);
    bytes.resolve(png);
    await expect(reader.open(input)).resolves.toMatchObject({ content: { mime: 'image/png' } });
  });

  it('uses the committed revocation to acknowledge delayed media without reopening the story', async () => {
    const targetStory = 'revoked-before-media';
    await send(payload(targetStory, revoke));
    const input = { ...payload(targetStory, image), media: descriptor };
    const source = new PostgresRichContentAuthority(f.runtime.db.runner, f.source);
    const writer = new ApplyStoryEvent(source, f.runtime.store, () => f.clock.now);
    const inbound = writer.forInbound(() => Promise.resolve(input));
    const request = f.requestFor(f.local, 'exclusive');

    const stored = await f.runtime.db.runner.run(request, (scope) =>
      inbound.applyInScope(scope, {}),
    );
    const committed = await f.runtime.db.runner.run(request, (scope) =>
      inbound.describeInScope(scope, {}),
    );

    const result = await f.runtime.db.admin.query<{ id: string }>(
      'SELECT id FROM media.story_metadata WHERE external_story_id=$1',
      [targetStory],
    );
    expect(stored).toEqual({
      status: 'revoked',
      media: { mediaId: descriptor.mediaId, durableJobId: result.rows[0]?.id },
    });
    expect(committed).toEqual(stored);
    expect(await f.runtime.reader.execute(localRead)).toMatchObject({
      status: 'complete',
      stories: [],
    });
  });

  it('keeps the original microseconds when a live event expires an imported story', async () => {
    const { admin } = f.runtime.db;
    const begins = new Date(start).toISOString().replace('.000Z', '.123456Z');
    const ends = new Date(start + 2 * hour).toISOString().replace('.000Z', '.654321Z');
    await admin.query(
      `INSERT INTO media.story_metadata
        (id,tenant_id,account_id,author_id,external_story_id,state,account_generation,kind,body,
         published_at,provider_expires_at,expires_at)
       VALUES (gen_random_uuid(),$1,$2,$3,'imported','published',$4,'text','synthetic',$5,$6,$6)`,
      [f.local.tenantId, f.local.accountId, author.id, f.local.accountGeneration, begins, ends],
    );
    f.clock.now = start + 2 * hour + 654;
    expect(await f.runtime.reader.execute(localRead)).toMatchObject({
      status: 'complete',
      stories: [{ kind: 'text', text: 'synthetic' }],
    });
    expect(await send(payload('imported', published))).toEqual({ status: 'conflict' });
    f.clock.now += 1;
    expect(await send(payload('imported', published))).toEqual({ status: 'expired' });
    expect(await send(payload('imported', revoke))).toEqual({ status: 'revoked' });
    expect(await send(payload('imported', published))).toEqual({ status: 'revoked' });
    const result = await admin.query(
      `SELECT state, published_at=$1 AS original_start,
              provider_expires_at=$2 AND expires_at=$2 AS original_end
       FROM media.story_metadata WHERE external_story_id='imported'`,
      [begins, ends],
    );
    expect(result.rows).toEqual([{ state: 'revoked', original_start: true, original_end: true }]);
  });

  it('resolves owning Media from the stock AppModule and denies unissued proofs without dispatch', async () => {
    vi.stubEnv('DATABASE_URL', f.runtime.db.runtimeUrl);
    vi.stubEnv('LOCAL_AUTH_PUBLIC_ORIGIN', 'https://rich-content.example.invalid');
    const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    try {
      app.setGlobalPrefix('api');
      app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
      await app.listen(0, '127.0.0.1');
      expect((await fetch(new URL('/api/health', await app.getUrl()))).status).toBe(200);

      const { input } = await setup();
      await expect(app.get(ReadStoryMedia).open(input)).rejects.toMatchObject({
        code: 'RESOURCE_UNAVAILABLE',
      });
      expect(input.read).not.toHaveBeenCalled();
      expect(await app.get(ReadStoryMetadata).execute(localRead)).toEqual({ status: 'denied' });
      expect(await app.get(ApplyStoryEvent).execute({})).toEqual({ status: 'denied' });
      expect(
        await app.get(CheckAvatarAuthority).prepare({ ...localRead, operation: 'avatar' }),
      ).toBeNull();
    } finally {
      await app.close();
      vi.unstubAllEnvs();
    }
  }, 30000);
});

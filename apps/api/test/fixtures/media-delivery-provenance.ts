import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import type { AttachmentsFixture } from './media-delivery.js';
import { auth, contentUrl } from './media-delivery-matrix.js';

export function registerCachedProvenance(get: () => AttachmentsFixture): void {
  it.each(['protected', 'viewOnce', 'control', 'tombstone', 'cutoff', 'unsupported'] as const)(
    'cached bytes cannot bypass current %s provenance',
    async (mode) => {
      const f = get();
      const { c, descriptor, path } = await availableFixture(f);
      const filesBefore = (await f.storage.files()).length;
      await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.initialize(scope, {
          target: descriptor.target,
          unsupported: mode === 'unsupported',
          provenance: {
            ...descriptor.metadata.provenance,
            protected: mode === 'protected',
            viewOnce: mode === 'viewOnce',
            control: mode === 'control',
            tombstone: mode === 'tombstone',
            cutoffAt:
              mode === 'cutoff'
                ? '2026-01-03T00:00:00.000Z'
                : descriptor.metadata.provenance.cutoffAt,
          },
        }),
      );
      expect((await f.storage.files()).length).toBe(filesBefore);
      const denied = await fetch(contentUrl(path, c.messageId), {
        headers: { ...auth(c), range: 'bytes=0-0' },
      });
      expect(denied.status).toBe(404);
      expect(denied.headers.get('content-range')).toBeNull();
      expect(denied.headers.get('content-disposition')).toBeNull();
    },
    30000,
  );
}

async function availableFixture(f: AttachmentsFixture) {
  const c = await f.seed(),
    descriptor = await f.workflows.descriptor(c);
  const bytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  const input = {
    target: descriptor.target,
    jobId: descriptor.metadata.jobId,
    storageKey: randomUUID(),
    bytes,
  };
  await f.workflows.metadata(c, (scope) => f.workflows.availability.prepareContent(scope, input));
  await f.workflows.metadata(c, (scope) => f.workflows.availability.complete(scope, input));
  const uploaded = await f.upload(c),
    path = new URL(
      '/api/v1/subjects/' + c.subjectId + '/attachments/' + descriptor.target.id,
      uploaded.url,
    ).href;
  const available = await fetch(contentUrl(path, c.messageId), { headers: auth(c) });
  expect(available.status).toBe(200);
  expect(new Uint8Array(await available.arrayBuffer())).toEqual(bytes);
  return { c, descriptor, path };
}

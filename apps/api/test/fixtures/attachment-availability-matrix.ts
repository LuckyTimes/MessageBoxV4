import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AttachmentsFixture, AttachmentScenario } from './attachments.js';
import type { CompleteAttachmentAvailability } from '../../src/modules/media/application/attachment-availability.facade.js';
import type { AttachmentAvailabilityMetadata } from '../../src/modules/media/domain/attachment-availability.js';
import { validateImportMapping } from '../../src/modules/media/domain/attachment-availability.js';

function protection(
  metadata: AttachmentAvailabilityMetadata,
  kind: 'protected' | 'viewOnce' | 'control' | 'tombstone' | 'cutoff',
) {
  const current = metadata.provenance;
  return kind === 'cutoff'
    ? { ...current, cutoffAt: '2026-01-03T00:00:00.000Z' }
    : { ...current, [kind]: true };
}
async function seedPrivate(f: AttachmentsFixture) {
  const c = await f.seed();
  const descriptor = await f.workflows.descriptor(c);
  const original = descriptor.metadata;
  const input = {
    target: descriptor.target,
    jobId: original.jobId,
    storageKey: 'privacy-' + original.id,
    bytes: Buffer.from('private inbound'),
  };
  await f.workflows.metadata(c, (scope) => f.workflows.availability.prepareContent(scope, input));
  await f.workflows.metadata(c, (scope) => f.workflows.availability.complete(scope, input));
  return { c, original, input };
}
async function verifyPrivateRead(
  f: AttachmentsFixture,
  c: AttachmentScenario,
  input: CompleteAttachmentAvailability,
): Promise<void> {
  expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({
    ok: true,
    sha256: createHash('sha256').update(input.bytes).digest('hex'),
  });
  expect(await f.read(c, input.target.id)).toMatchObject({ ok: false });
}
function registerProtection(getFixture: () => AttachmentsFixture): void {
  describe.each(['protected', 'viewOnce', 'control', 'tombstone', 'cutoff'] as const)(
    'durable incoming %s privacy',
    (kind) => {
      let c: AttachmentScenario, input: CompleteAttachmentAvailability;
      let original: AttachmentAvailabilityMetadata;
      beforeAll(async () => {
        const f = getFixture();
        ({ c, original, input } = await seedPrivate(f));
      });
      it('reads available bytes only through current message authorization', async () => {
        const f = getFixture();
        await verifyPrivateRead(f, c, input);
      });
      it('invalidates available content and rejects cached completion', async () => {
        const f = getFixture();
        const metadata = await f.workflows.metadata(c, (scope) =>
          f.workflows.availability.initialize(scope, {
            target: input.target,
            unsupported: false,
            provenance: protection(original, kind),
          }),
        );
        expect(metadata.state).toBe('unsupported');
        await expect(
          f.workflows.metadata(c, (scope) => f.workflows.availability.complete(scope, input)),
        ).rejects.toMatchObject({
          code: 'RESOURCE_UNAVAILABLE',
        });
        expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({ ok: false });
      });
      it('retains privacy through restart and stale initialization', async () => {
        const f = getFixture();
        await f.restartAfterCrash();
        const metadata = await f.workflows.metadata(c, (scope) =>
          f.workflows.availability.initialize(scope, {
            target: input.target,
            unsupported: false,
            provenance: original.provenance,
          }),
        );
        expect(metadata.state).toBe('unsupported');
        expect(metadata.jobId).toBe(original.jobId);
        expect(metadata.provenance).toMatchObject(protection(original, kind));
        expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({ ok: false });
      });
    },
  );
}
function registerPending(getFixture: () => AttachmentsFixture): void {
  describe('incoming pending job and locator binding', () => {
    let c: AttachmentScenario, input: CompleteAttachmentAvailability;
    beforeAll(async () => {
      const f = getFixture();
      c = await f.seed();
      const { target, metadata } = await f.workflows.descriptor(c);
      input = {
        target,
        jobId: metadata.jobId,
        storageKey: 'stable-object',
        bytes: Buffer.from('stable inbound content'),
      };
      await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.prepareContent(scope, input),
      );
    });
    it('refuses pending reads and replacement locator or byte content', async () => {
      const f = getFixture();
      expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({ ok: false });
      await expect(
        f.workflows.metadata(c, (scope) =>
          f.workflows.availability.prepareContent(scope, { ...input, storageKey: 'replacement' }),
        ),
      ).rejects.toMatchObject({ code: 'COMMAND_CONFLICT' });
      await expect(
        f.workflows.metadata(c, (scope) =>
          f.workflows.availability.complete(scope, { ...input, bytes: Buffer.from('replacement') }),
        ),
      ).rejects.toMatchObject({ code: 'COMMAND_CONFLICT' });
    });
    it('resumes the same persisted job after restart', async () => {
      const f = getFixture();
      await f.restartAfterCrash();
      const result = await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.complete(scope, input),
      );
      expect(result).toMatchObject({ state: 'available', jobId: input.jobId });
      expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({
        ok: true,
        sha256: createHash('sha256').update(input.bytes).digest('hex'),
      });
    });
  });
}
async function importPending(
  f: AttachmentsFixture,
  c: AttachmentScenario,
  input: CompleteAttachmentAvailability,
  retryAt: string,
): Promise<void> {
  const bytes = input.bytes;
  const directory = join(f.storage.root, 'synthetic-import');
  await mkdir(directory, { mode: 0o700 });
  const source = join(directory, 'file.pending');
  try {
    await writeFile(source, bytes, { mode: 0o600 });
    const actual = await readFile(source);
    const mapping = validateImportMapping({
      sourceRelativePath: 'legacy/file.pending',
      targetKey: input.storageKey,
      bytes: actual.length,
      sha256: createHash('sha256').update(actual).digest('hex'),
    });
    expect(mapping.sourceRelativePath).toBe('legacy/file.pending');
    expect(mapping.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
    await f.workflows.metadata(c, (scope) =>
      f.workflows.availability.prepareContent(scope, { ...input, bytes: actual }),
    );
    const failed = await f.workflows.metadata(c, (scope) =>
      f.workflows.availability.fail(scope, {
        target: input.target,
        jobId: input.jobId,
        retryAt,
      }),
    );
    expect(failed).toMatchObject({
      state: 'failed',
      jobId: input.jobId,
      retryAt,
      bytes: mapping.bytes,
      sha256: mapping.sha256,
    });
    expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({ ok: false });
  } finally {
    await rm(directory, { recursive: true });
  }
}
function registerImport(getFixture: () => AttachmentsFixture): void {
  describe('synthetic import contract', () => {
    let c: AttachmentScenario, input: CompleteAttachmentAvailability;
    const bytes = Buffer.from('synthetic legacy bytes /+/+');
    const retryAt = '2026-11-15T00:00:00.000Z';
    beforeAll(async () => {
      const f = getFixture();
      c = await f.seed();
      const { target, metadata } = await f.workflows.descriptor(c);
      input = { target, jobId: metadata.jobId, storageKey: 'explicit-import', bytes };
    });
    it('maps actual pending bytes and preserves retry without making them readable', async () => {
      const f = getFixture();
      await importPending(f, c, input, retryAt);
    });
    it('keeps the mapping byte hash and identity when retry finishes after restart', async () => {
      const f = getFixture();
      await f.restartAfterCrash();
      const before = await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.describe(scope, input.target),
      );
      expect(before).toMatchObject({ state: 'failed', retryAt, jobId: input.jobId });
      const result = await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.complete(scope, input),
      );
      expect(result).toMatchObject({ state: 'available', retryAt: null, jobId: input.jobId });
      expect(await f.read(c, input.target.id, c.messageId)).toMatchObject({
        ok: true,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
    });
  });
}
function registerMalformedProvenance(getFixture: () => AttachmentsFixture): void {
  it('rejects invalid provenance without changing the durable descriptor', async () => {
    const f = getFixture(),
      c = await f.seed();
    const { target, metadata } = await f.workflows.descriptor(c);
    await expect(
      f.workflows.metadata(c, (scope) =>
        f.workflows.availability.initialize(scope, {
          target,
          unsupported: false,
          provenance: { ...metadata.provenance, sourceAt: 'invalid' },
        }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(
      await f.workflows.metadata(c, (scope) => f.workflows.availability.describe(scope, target)),
    ).toEqual(metadata);
    expect(await f.read(c, target.id, c.messageId)).toMatchObject({ ok: false });
  });
}
export function registerAttachmentAvailabilityMatrix(getFixture: () => AttachmentsFixture): void {
  registerMalformedProvenance(getFixture);
  registerProtection(getFixture);
  registerPending(getFixture);
  registerImport(getFixture);
}

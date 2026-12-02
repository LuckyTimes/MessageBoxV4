import { attachmentJournal } from './attachment-storage.js';
import { z } from 'zod';
import { beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { secondAttachmentMessage } from './attachment-workflows.js';
import { fencedMutation } from './attachment-matrix.js';
import type { AttachmentsFixture, AttachmentScenario } from './attachments.js';
import type { CompleteAttachmentAvailability } from '../../src/modules/media/application/attachment-availability.facade.js';

function registerAssociationFences(getFixture: () => AttachmentsFixture): void {
  describe.each(['transfer', 'closed'] as const)('association versus %s', (kind) => {
    let c: AttachmentScenario, id: string;
    const key = randomUUID();
    beforeAll(async () => {
      const f = getFixture();
      c = await f.seed();
      id = (await f.result(await f.upload(c))).id;
    });
    it('serializes association under the genuine authority fence', async () => {
      const f = getFixture();
      await f.controlBarrier('barrier');
      const pending = f.associate(c, id, key);
      try {
        await f.controlBarrier('written');
        expect(await fencedMutation(f, c, kind)).toBe(false);
      } finally {
        await f.controlBarrier('release');
      }
      expect((await f.result(await pending)).message_id).toBe(c.messageId);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
    it('rejects the old association replay after the authority change', async () => {
      const f = getFixture();
      expect(await fencedMutation(f, c, kind)).toBe(true);
      expect([401, 403, 404, 409]).toContain((await f.associate(c, id, key)).status);
      expect(await f.rows(c)).toBe(1);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
  });
}
async function preparePurge(f: AttachmentsFixture, c: AttachmentScenario, id: string) {
  attachmentJournal({ kind: 'purge-setup-start', at: Date.now() });
  await f.result(await f.associate(c, id));
  const incoming = { ...c, messageId: await secondAttachmentMessage(f, c) };
  const descriptor = await f.workflows.descriptor(incoming);
  const input = {
    target: descriptor.target,
    jobId: descriptor.metadata.jobId,
    storageKey: 'purge-target',
    bytes: Buffer.from('purged incoming'),
  };
  await f.workflows.metadata(incoming, (scope) =>
    f.workflows.availability.prepareContent(scope, input),
  );
  await f.workflows.metadata(incoming, (scope) => f.workflows.availability.complete(scope, input));
  expect(await f.read(c, id, c.messageId)).toMatchObject({ ok: true });
  expect(await f.read(incoming, input.target.id, incoming.messageId)).toMatchObject({ ok: true });
  attachmentJournal({ kind: 'purge-setup-complete', at: Date.now() });
  return { incoming, input, before: (await f.storage.files()).length };
}
async function observedPurge(f: AttachmentsFixture, c: AttachmentScenario, id: string) {
  try {
    return await preparePurge(f, c, id);
  } catch (error: unknown) {
    attachmentJournal({
      kind: 'purge-setup-error',
      name: error instanceof Error ? error.name : 'unknown',
      code: z.object({ code: z.string() }).safeParse(error).data?.code,
    });
    throw error;
  }
}
function registerPurge(getFixture: () => AttachmentsFixture): void {
  describe('durable purge of uploaded and incoming bytes', () => {
    let c: AttachmentScenario, id: string, input: CompleteAttachmentAvailability;
    let before: number;
    let incoming: AttachmentScenario;
    beforeAll(async () => {
      const f = getFixture();
      c = await f.seed();
      id = (await f.result(await f.upload(c))).id;
    });
    beforeAll(async () => {
      ({ incoming, input, before } = await observedPurge(getFixture(), c, id));
    });
    it('invalidates both kinds before deletion and rejects late completion', async () => {
      const f = getFixture();
      expect(await f.purge(c)).toMatchObject({ ok: true });
      expect(await f.states(c)).toEqual(['cleanup']);
      expect(await f.read(c, id, c.messageId)).toMatchObject({ ok: false });
      expect(await f.read(incoming, input.target.id, incoming.messageId)).toMatchObject({
        ok: false,
      });
      await expect(
        f.workflows.metadata(incoming, (scope) => f.workflows.availability.complete(scope, input)),
      ).rejects.toMatchObject({
        code: 'RESOURCE_UNAVAILABLE',
      });
      expect((await f.associate(c, id)).status).toBe(404);
    });
    it('retains failed deletion then removes exact private bytes after restart', async () => {
      const f = getFixture();
      await f.fault('recover');
      expect(await f.recover(c)).toMatchObject({ ok: false });
      expect(await f.states(c)).toEqual(['cleanup']);
      expect((await f.storage.files()).length).toBe(before);
      await f.restartAfterCrash();
      expect(await f.recover(c)).toMatchObject({ ok: true, cleaned: 2 });
      expect((await f.storage.files()).length).toBe(before - 2);
      expect(await f.states(c)).toEqual(['failed']);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
  });
}
function registerSelectors(getFixture: () => AttachmentsFixture): void {
  describe('malformed and foreign nested selectors', () => {
    let a: AttachmentScenario, b: AttachmentScenario, id: string;
    beforeAll(async () => {
      const f = getFixture();
      a = await f.seed();
      b = await f.seed();
      id = (await f.result(await f.upload(a))).id;
    });
    it.each(['malformed', 'foreign'] as const)('rejects %s session selector', async (kind) => {
      const f = getFixture();
      const control = { ...f.control(a), session_id: kind === 'malformed' ? 'bad' : b.sessionId };
      expect([404, 409, 422]).toContain((await f.upload(a, { rawControl: control })).status);
      expect(await f.rows(a)).toBe(1);
    });
    it.each(['message', 'upload', 'subject'] as const)('rejects malformed %s id', async (kind) => {
      const f = getFixture();
      const result =
        kind === 'subject'
          ? await f.upload(a, { subjectId: 'bad' })
          : await f.associate(
              a,
              kind === 'upload' ? 'bad' : id,
              randomUUID(),
              kind === 'message' ? 'bad' : a.messageId,
            );
      expect(result.status).toBe(422);
      expect(await f.baseFixture.effects(a)).toBe(0);
    });
    it('rejects two multipart files without another object or send', async () => {
      const f = getFixture();
      expect((await f.upload(a, { secondFile: true })).status).toBe(422);
      expect(await f.rows(a)).toBe(1);
      expect(await f.baseFixture.effects(a)).toBe(0);
    });
    it('rejects a foreign message and unsupported outbound rich kind', async () => {
      const f = getFixture();
      expect((await f.associate(a, id, randomUUID(), b.messageId)).status).toBe(404);
      expect((await f.upload(a, { rawControl: { ...f.control(a), kind: 'image' } })).status).toBe(
        422,
      );
      expect(await f.rows(a)).toBe(1);
      expect(await f.rows(b)).toBe(0);
      expect(await f.baseFixture.effects(a)).toBe(0);
    });
  });
}
function registerInterruptedUpload(getFixture: () => AttachmentsFixture): void {
  it('rejects an actually interrupted HTTP multipart without partial bytes, orphan or send', async () => {
    const f = getFixture();
    const c = await f.seed();
    const before = await f.storage.files();
    const witness = z
      .object({
        prefixBytes: z.number().positive(),
        received: z.object({ complete: z.literal(false), bytes: z.number().positive() }),
        finished: z.object({
          aborted: z.literal(true),
          complete: z.literal(false),
          rejected: z.literal(true),
          bytes: z.number().positive(),
        }),
      })
      .parse(await f.interruptUpload(c));
    expect(witness.finished.bytes).toBe(witness.prefixBytes);
    expect(witness.received.bytes).toBeGreaterThan(0);
    expect(await f.rows(c)).toBe(0);
    expect(await f.storage.files()).toEqual(before);
    expect(await f.read(c, randomUUID())).toMatchObject({ ok: false });
    expect(await f.baseFixture.effects(c)).toBe(0);
    expect(await f.recover(c)).toMatchObject({ ok: true, cleaned: 0 });
    expect(await f.storage.files()).toEqual(before);
  });
}
export function registerAttachmentFences(getFixture: () => AttachmentsFixture): void {
  registerInterruptedUpload(getFixture);
  registerAssociationFences(getFixture);
  registerPurge(getFixture);
  registerSelectors(getFixture);
}

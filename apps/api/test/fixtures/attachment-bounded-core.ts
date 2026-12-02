import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { attachmentJournal } from './attachment-storage.js';
import type { AttachmentsFixture, AttachmentScenario } from './attachments.js';

let activePhase: string | undefined;
let activeWork: Promise<unknown> | undefined;
let phaseBlocked = false;
export function guardAttachmentAction(): void {
  if (phaseBlocked) throw new Error('Attachment phase execution is blocked');
}
export function assertAttachmentPhaseIdle(): void {
  if (activePhase !== undefined) phaseBlocked = true;
  guardAttachmentAction();
}
export async function drainAttachmentPhase(): Promise<void> {
  await activeWork;
}
export async function attachmentHttpAction(work: () => Promise<Response>): Promise<Response> {
  guardAttachmentAction();
  const response = await work();
  guardAttachmentAction();
  return response;
}
export function nativeAttachmentTest(name: string, work: () => Promise<void>): void {
  it(name, () => phase('test:' + name, work), 30000);
}
async function phase<T>(name: string, work: () => Promise<T>): Promise<T> {
  assertAttachmentPhaseIdle();
  activePhase = name;
  const start = performance.now();
  const deadline = setTimeout(() => {
    phaseBlocked = true;
    attachmentJournal({ kind: 'native-phase-deadline', name, at: Date.now() });
  }, 30000);
  attachmentJournal({ kind: 'bounded-phase-start', name, at: Date.now() });
  try {
    const operation = work();
    activeWork = operation;
    const value = await operation;
    const durationMs = performance.now() - start;
    attachmentJournal({ kind: 'bounded-phase-end', name, durationMs, at: Date.now() });
    if (durationMs > 30000) {
      phaseBlocked = true;
      throw new Error('Attachment phase exceeded 30000ms');
    }
    return value;
  } catch (error: unknown) {
    phaseBlocked = true;
    attachmentJournal({
      kind: 'bounded-phase-error',
      name,
      durationMs: performance.now() - start,
      errorName: error instanceof Error ? error.name : 'unknown',
      code: z.object({ code: z.string() }).safeParse(error).data?.code,
    });
    throw error;
  } finally {
    clearTimeout(deadline);
    activePhase = undefined;
    activeWork = undefined;
  }
}
function setup(name: string, work: () => Promise<void>): void {
  beforeAll(() => phase(name, work), 30000);
}
function registerDocument(getFixture: () => AttachmentsFixture): void {
  describe('document byte limit', () => {
    let c: AttachmentScenario, response: Response, upload: () => Promise<Response>;
    let bytes: Buffer, expectedHash: string;
    const size = 52428800;
    const mime = 'application/octet-stream';
    setup('document.seed', async () => {
      c = await getFixture().seed();
    });
    setup('document.prepare-body-hash', async () => {
      const f = getFixture();
      bytes = Buffer.alloc(size, 255);
      expectedHash = createHash('sha256').update(bytes).digest('hex');
      upload = f.prepareUpload(c, { bytes, mime, control: f.control(c, 'document') });
      await Promise.resolve();
    });
    setup('document.actual-http', async () => {
      response = await upload();
    });
    it('accepts the exact limit and preserves actual byte hash', async () => {
      const f = getFixture();
      const row = await f.result(response);
      expect(row.bytes).toBe(size);
      expect(row.sha256).toBe(expectedHash);
      expect(await f.rows(c)).toBe(1);
    });
    nativeAttachmentTest('rejects limit plus one without another persisted object', async () => {
      const f = getFixture();
      expect(
        (
          await f.upload(c, {
            bytes: Buffer.concat([bytes, Buffer.from([255])]),
            mime,
            control: f.control(c, 'document'),
          })
        ).status,
      ).toBe(422);
      expect(await f.rows(c)).toBe(1);
    });
  });
}
function registerReplay(getFixture: () => AttachmentsFixture): void {
  describe('bounded conflicting upload replay', () => {
    let c: AttachmentScenario, control: ReturnType<AttachmentsFixture['control']>;
    setup('replay.seed', async () => {
      const f = getFixture();
      c = await f.seed();
      control = f.control(c);
    });
    setup('replay.baseline-http', async () => {
      const f = getFixture();
      await f.result(await f.upload(c, { control }));
    });
    nativeAttachmentTest('denies conflicting upload replay and stale generation', async () => {
      const f = getFixture();
      expect((await f.upload(c, { control, bytes: Buffer.from('different') })).status).toBe(409);
      expect(
        (await f.upload(c, { control: { ...f.control(c), dialog_generation: 1 } })).status,
      ).toBe(404);
      expect(await f.rows(c)).toBe(1);
    });
  });
}
function registerFaults(getFixture: () => AttachmentsFixture): void {
  describe.each(['finalize', 'commit'] as const)('bounded %s compensation', (fault) => {
    let c: AttachmentScenario, before: number, response: Response;
    setup(fault + '.seed', async () => {
      const f = getFixture();
      c = await f.seed();
      before = (await f.storage.files()).length;
    });
    setup(fault + '.arm', async () => {
      await getFixture().fault(fault);
    });
    setup(fault + '.actual-http', async () => {
      response = await getFixture().upload(c);
    });
    it('compensates ' + fault + ' failure without accessible partial bytes', async () => {
      const f = getFixture();
      expect(response.status).toBe(503);
      expect(await f.states(c)).toEqual(['failed']);
      expect((await f.storage.files()).length).toBe(before);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
  });
}
function registerCleanup(getFixture: () => AttachmentsFixture): void {
  describe('bounded durable cleanup recovery', () => {
    let c: AttachmentScenario, response: Response;
    let beforeRestart: readonly string[];
    setup('cleanup.seed', async () => {
      c = await getFixture().seed();
    });
    setup('cleanup.arm', async () => {
      await getFixture().fault('cleanup');
    });
    setup('cleanup.actual-http', async () => {
      response = await getFixture().upload(c);
    });
    setup('cleanup.before-restart', async () => {
      expect(response.status).toBe(503);
      beforeRestart = await getFixture().states(c);
      expect(beforeRestart).toEqual(['cleanup']);
    });
    setup('cleanup.actual-restart', () => getFixture().restartAfterCrash());
    nativeAttachmentTest('keeps failed cleanup durable and recovers it explicitly', async () => {
      const f = getFixture();
      expect(response.status).toBe(503);
      expect(beforeRestart).toEqual(['cleanup']);
      expect(await f.recover(c)).toMatchObject({
        ok: true,
        cleaned: 1,
      });
      expect(await f.states(c)).toEqual(['failed']);
    });
  });
}
function registerIntegrated(getFixture: () => AttachmentsFixture): void {
  describe('bounded integrated upload', () => {
    let c: AttachmentScenario;
    let row: Awaited<ReturnType<AttachmentsFixture['workflows']['upload']>>;
    setup('integrated.seed-enable', async () => {
      const f = getFixture();
      c = await f.seed();
      f.workflows.enable(c);
    });
    setup('integrated.actual-workflow', async () => {
      row = await getFixture().workflows.upload(c);
    });
    it('uses the production integrated upload workflow with a current synthetic dialog proof', async () => {
      const f = getFixture();
      expect(row.state).toBe('uploaded');
      expect(await f.rows(c)).toBe(1);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
  });
}
export function registerBoundedAttachmentCore(getFixture: () => AttachmentsFixture): void {
  registerDocument(getFixture);
  registerReplay(getFixture);
  registerFaults(getFixture);
  registerCleanup(getFixture);
  registerIntegrated(getFixture);
}

export { setup as nativeAttachmentSetup };

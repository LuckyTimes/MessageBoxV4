import {
  registerBoundedAttachmentCore,
  nativeAttachmentTest,
  nativeAttachmentSetup,
  assertAttachmentPhaseIdle,
  drainAttachmentPhase,
} from '../fixtures/attachment-bounded-core.js';
import { attachmentGroup } from '../fixtures/attachment-storage.js';
import { registerAttachmentFences } from '../fixtures/attachment-fences.js';
import { registerAttachmentAvailabilityMatrix } from '../fixtures/attachment-availability-matrix.js';
import { registerAttachmentMatrix } from '../fixtures/attachment-matrix.js';
import { validateImportMapping } from '../../src/modules/media/domain/attachment-availability.js';
import { createHash, randomUUID } from 'node:crypto';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  openAttachmentsFixture,
  type AttachmentsFixture,
  type AttachmentScenario,
} from '../fixtures/attachments.js';
let f: AttachmentsFixture;
const group = attachmentGroup();
let closeFixture: (() => Promise<void>) | undefined;
nativeAttachmentSetup('native.open', async () => {
  f = await openAttachmentsFixture();
  closeFixture = () => f.close();
});
beforeEach(assertAttachmentPhaseIdle);
afterAll(async () => {
  try {
    await drainAttachmentPhase();
  } finally {
    await closeFixture?.();
  }
}, 30000);
if (group === 'core') {
  registerBoundedAttachmentCore(() => f);
  let associationScenario: AttachmentScenario;
  let associationUpload: Awaited<ReturnType<AttachmentsFixture['result']>>;
  let raceScenario: AttachmentScenario;
  let raceControl: ReturnType<AttachmentsFixture['control']>;
  let raceRows: readonly (Awaited<ReturnType<AttachmentsFixture['result']>> | null)[];
  const associationBytes = Buffer.from('private synthetic document');
  nativeAttachmentSetup('core.association-replay-setup', async () => {
    associationScenario = await f.seed();
    associationUpload = await f.result(
      await f.upload(associationScenario, { bytes: associationBytes }),
    );
    raceScenario = await f.seed();
    raceControl = f.control(raceScenario);
    const raced = await Promise.all([
      f.upload(raceScenario, { control: raceControl }),
      f.upload(raceScenario, { control: raceControl }),
    ]);
    raceRows = await Promise.all(raced.map((response) => f.raceResult(response)));
  });

  nativeAttachmentTest(
    'uploads actual private document bytes and atomically associates once without sending',
    async () => {
      const c = associationScenario;
      const bytes = associationBytes;
      const row = associationUpload;
      expect(row.state).toBe('uploaded');
      expect(row.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
      expect(await f.storage.hashes()).toContain(row.sha256);
      expect(row).not.toHaveProperty('url');
      const key = randomUUID();
      const first = await f.result(await f.associate(c, row.id, key));
      const replay = await f.result(await f.associate(c, row.id, key));
      expect(first.attachment_id).toBe(replay.attachment_id);
      expect(first.message_id).toBe(c.messageId);
      expect(await f.baseFixture.effects(c)).toBe(0);
      expect(await f.rows(c)).toBe(1);
    },
  );
  describe.each(['voice'] as const)('%s byte limit', (kind) => {
    let c: AttachmentScenario;
    const size = 20971520;
    const bytes = Buffer.alloc(size, 255);
    bytes.set(Buffer.from('OggS'));
    const mime = 'audio/ogg';
    beforeAll(async () => {
      assertAttachmentPhaseIdle();
      c = await f.seed();
    });
    nativeAttachmentTest('accepts the exact limit and preserves actual byte hash', async () => {
      const row = await f.result(await f.upload(c, { bytes, mime, control: f.control(c, kind) }));
      expect(row.bytes).toBe(size);
      expect(row.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
      expect(await f.rows(c)).toBe(1);
    });
    nativeAttachmentTest('rejects limit plus one without another persisted object', async () => {
      expect(
        (
          await f.upload(c, {
            bytes: Buffer.concat([bytes, Buffer.from([255])]),
            mime,
            control: f.control(c, kind),
          })
        ).status,
      ).toBe(422);
      expect(await f.rows(c)).toBe(1);
    });
  });
  nativeAttachmentTest('rejects a false MIME before persisting a row or bytes', async () => {
    const c = await f.seed();
    expect((await f.upload(c, { mime: 'application/pdf' })).status).toBe(422);
    expect(await f.rows(c)).toBe(0);
  });
  nativeAttachmentTest('rejects cross-tenant subject substitution without mutation', async () => {
    const a = await f.seed(),
      b = await f.seed();
    expect((await f.upload(a, { subjectId: b.subjectId })).status).toBe(404);
    expect(await f.rows(a)).toBe(0);
    expect(await f.rows(b)).toBe(0);
  });
  nativeAttachmentTest(
    'rejects cookie escalation when an Authorization header is present',
    async () => {
      const c = await f.seed();
      expect((await f.upload(c, { headers: { authorization: 'Bearer invalid' } })).status).toBe(
        403,
      );
      expect(await f.rows(c)).toBe(0);
    },
  );
  nativeAttachmentTest(
    'serializes identical upload replay to one durable object and descriptor',
    async () => {
      const c = raceScenario,
        control = raceControl;
      const rows = raceRows;
      expect(new Set(rows.filter((row) => row !== null).map((row) => row.id)).size).toBe(1);
      const replay = await f.result(await f.upload(c, { control }));
      expect(rows.find((row) => row !== null)?.id).toBe(replay.id);
      expect(await f.rows(c)).toBe(1);
    },
  );
  nativeAttachmentTest('reauthorizes replay after responsibility transfer', async () => {
    const c = await f.seed(),
      control = f.control(c);
    await f.result(await f.upload(c, { control }));
    await f.baseFixture.access.database.admin.query(
      'UPDATE messaging.responsibilities SET owner_user_id=$1 WHERE tenant_id=$2',
      [c.auth.targetId, c.auth.tenantId],
    );
    expect((await f.upload(c, { control })).status).toBe(409);
    expect(await f.rows(c)).toBe(1);
  });
  nativeAttachmentTest(
    'does not let a foreign upload become a local message association',
    async () => {
      const a = await f.seed(),
        b = await f.seed();
      const row = await f.result(await f.upload(a));
      expect((await f.associate(b, row.id)).status).toBe(404);
      expect(await f.baseFixture.effects(b)).toBe(0);
    },
  );
  nativeAttachmentTest(
    'sanitizes display separators without using filename as a storage locator',
    async () => {
      const c = await f.seed();
      const row = await f.result(await f.upload(c, { filename: '../../секрет.txt' }));
      expect(row.filename).toBe('.._.._секрет.txt');
      expect(await f.storage.files()).not.toContain(row.filename);
    },
  );

  nativeAttachmentTest(
    'authorizes own unattached private bytes without exposing a locator',
    async () => {
      const result = await f.read(raceScenario, raceRows.find((row) => row !== null)?.id ?? '');
      expect(result).toMatchObject({ ok: true, id: raceRows.find((row) => row !== null)?.id });
      expect(result).not.toHaveProperty('storageKey');
      expect(result).not.toHaveProperty('url');
    },
  );
  nativeAttachmentTest('denies unattached bytes from another tenant', async () => {
    const foreign = await f.seed();
    expect(await f.read(foreign, associationUpload.id)).toMatchObject({
      ok: false,
      code: 'RESOURCE_UNAVAILABLE',
    });
  });

  for (const fault of ['write', 'rename'] as const) {
    nativeAttachmentTest(
      'compensates ' + fault + ' failure without accessible partial bytes',
      async () => {
        const c = await f.seed();
        const before = (await f.storage.files()).length;
        await f.fault(fault);
        expect((await f.upload(c)).status).toBe(503);
        expect(await f.states(c)).toEqual(['failed']);
        expect((await f.storage.files()).length).toBe(before);
        expect(await f.baseFixture.effects(c)).toBe(0);
      },
    );
  }
  nativeAttachmentTest(
    'denies integration upload when the current allowlist excludes media',
    async () => {
      const c = await f.seed();
      await expect(f.workflows.upload(c)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
      expect(await f.rows(c)).toBe(0);
    },
  );

  nativeAttachmentTest(
    'persists inbound pending content identity and completes verified bytes with the same job',
    async () => {
      const c = await f.seed();
      const { target, metadata } = await f.workflows.descriptor(c);
      expect(metadata.state).toBe('pending');
      expect(metadata).not.toHaveProperty('url');
      const input = {
        target,
        jobId: metadata.jobId,
        storageKey: 'inbound-' + target.id,
        bytes: Buffer.from('inbound synthetic image bytes'),
      };
      await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.prepareContent(scope, input),
      );
      const result = await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.complete(scope, input),
      );
      expect(result.state).toBe('available');
      expect(result.jobId).toBe(metadata.jobId);
      expect(result.sha256).toBe(createHash('sha256').update(input.bytes).digest('hex'));
    },
  );
  nativeAttachmentTest(
    'keeps protected descriptors unavailable with no writable completion',
    async () => {
      const c = await f.seed();
      const { target, metadata } = await f.workflows.descriptor(c, true);
      expect(metadata.state).toBe('unsupported');
      await expect(
        f.workflows.metadata(c, (scope) =>
          f.workflows.availability.prepareContent(scope, {
            target,
            jobId: metadata.jobId,
            storageKey: 'inbound-' + target.id,
            bytes: Buffer.from('protected'),
          }),
        ),
      ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
      expect(metadata).not.toHaveProperty('storageKey');
      expect(metadata).not.toHaveProperty('url');
    },
  );
  nativeAttachmentTest(
    'retains failed retry metadata and stable descriptor job identity',
    async () => {
      const c = await f.seed();
      const { target, metadata } = await f.workflows.descriptor(c);
      const retryAt = '2026-11-15T00:00:00.000Z';
      const result = await f.workflows.metadata(c, (scope) =>
        f.workflows.availability.fail(scope, { target, jobId: metadata.jobId, retryAt }),
      );
      expect(result).toMatchObject({ state: 'failed', jobId: metadata.jobId, retryAt });
      expect(result).not.toHaveProperty('url');
    },
  );
  it('preserves explicit import mapping and excludes hidden credential paths', () => {
    const input = {
      sourceRelativePath: 'legacy/file.pending',
      targetKey: 'mapped-object',
      bytes: associationUpload.bytes,
      sha256: associationUpload.sha256,
    };
    expect(validateImportMapping(input)).toEqual(input);
    expect(() =>
      validateImportMapping({ ...input, sourceRelativePath: '.telegram-app/credentials' }),
    ).toThrow();
    expect(() => validateImportMapping({ ...input, sourceRelativePath: '../outside' })).toThrow();
  });
}
if (group === 'matrix') registerAttachmentMatrix(() => f);
if (group === 'availability') registerAttachmentAvailabilityMatrix(() => f);
if (group === 'fences') registerAttachmentFences(() => f);

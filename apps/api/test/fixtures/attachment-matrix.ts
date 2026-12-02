import { nativeAttachmentTest, nativeAttachmentSetup } from './attachment-bounded-core.js';
import { mkdir, symlink, unlink, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  setAttachmentRole,
  mutateAttachmentAuthority,
  secondAttachmentMessage,
} from './attachment-workflows.js';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { randomUUID } from 'node:crypto';
import { describe, expect } from 'vitest';
import { z } from 'zod';
import type { AttachmentsFixture, AttachmentScenario } from './attachments.js';
import type { UploadMetadata } from '../../src/modules/media/domain/attachments.js';

async function linkedMessages(f: AttachmentsFixture, c: AttachmentScenario): Promise<number> {
  const result = await f.baseFixture.access.database.admin.query(
    'SELECT count(*)::int AS count FROM messaging.messages WHERE tenant_id=$1 AND cardinality(attachment_ids)>0',
    [c.auth.tenantId],
  );
  return z.object({ count: z.number() }).parse(result.rows[0]).count;
}
async function hideHistory(f: AttachmentsFixture, c: AttachmentScenario): Promise<void> {
  const db = f.baseFixture.access.database.admin;
  await db.query('DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2', [
    c.auth.tenantId,
    c.auth.actorId,
  ]);
  await db.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), c.auth.tenantId, c.auth.actorId, c.hiddenGroupId],
  );
  await db.query('UPDATE messaging.subjects SET current_group_id=$1 WHERE tenant_id=$2', [
    c.hiddenGroupId,
    c.auth.tenantId,
  ]);
}

function registerRoles(getFixture: () => AttachmentsFixture): void {
  const roles = [
    { role: 'manager', owner: false },
    { role: 'supervisor', owner: false },
    { role: 'tenant_admin', owner: false },
    { role: 'tenant_admin', owner: true },
  ] as const;
  for (const value of roles) {
    nativeAttachmentTest(
      `permits own active upload for ${value.role} owner=${String(value.owner)}`,
      async () => {
        const f = getFixture(),
          c = await f.seed();
        await setAttachmentRole(f, c, value.role, value.owner);
        expect((await f.result(await f.upload(c))).state).toBe('uploaded');
        expect(await f.baseFixture.effects(c)).toBe(0);
      },
    );
  }
  for (const value of roles) {
    nativeAttachmentTest(
      `does not bypass foreign responsibility for ${value.role} owner=${String(value.owner)}`,
      async () => {
        const f = getFixture(),
          c = await f.seed();
        await setAttachmentRole(f, c, value.role, value.owner);
        await f.baseFixture.access.database.admin.query(
          'UPDATE messaging.responsibilities SET owner_user_id=$1 WHERE tenant_id=$2',
          [c.auth.targetId, c.auth.tenantId],
        );
        expect((await f.upload(c)).status).toBe(409);
        expect(await f.rows(c)).toBe(0);
      },
    );
  }
}
function registerDenials(getFixture: () => AttachmentsFixture): void {
  for (const kind of ['disabled', 'revoked', 'closed', 'generation'] as const) {
    nativeAttachmentTest('denies stale authority after ' + kind, async () => {
      const f = getFixture(),
        c = await f.seed();
      await mutateAttachmentAuthority(f, c, kind);
      const response = await f.upload(c);
      expect([401, 403, 404, 409]).toContain(response.status);
      expect(await response.json()).not.toHaveProperty('id');
      expect(await f.rows(c)).toBe(0);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
  }
}
function registerAssociationRace(getFixture: () => AttachmentsFixture): void {
  describe('double association of one actual upload', () => {
    let c: AttachmentScenario,
      row: Awaited<ReturnType<AttachmentsFixture['result']>>,
      other: string;
    nativeAttachmentSetup('matrix.association.seed', async () => {
      const f = getFixture();
      c = await f.seed();
      row = await f.result(await f.upload(c));
      other = await secondAttachmentMessage(f, c);
    });
    nativeAttachmentTest('commits at most one message association and no sends', async () => {
      const f = getFixture();
      const outcomes = await Promise.all([
        f.associate(c, row.id),
        f.associate(c, row.id, randomUUID(), other),
      ]);
      expect(outcomes.filter((response) => response.status === 200)).toHaveLength(1);
      expect(outcomes.filter((response) => response.status === 409)).toHaveLength(1);
      expect(await linkedMessages(f, c)).toBe(1);
      expect(await f.rows(c)).toBe(1);
      expect(await f.baseFixture.effects(c)).toBe(0);
    });
  });
}
function registerAttachedReads(getFixture: () => AttachmentsFixture): void {
  describe('attached current and historical ACL', () => {
    let c: AttachmentScenario, row: Awaited<ReturnType<AttachmentsFixture['result']>>;
    nativeAttachmentSetup('matrix.attached-reads.seed', async () => {
      const f = getFixture();
      c = await f.seed();
      row = await f.result(await f.upload(c));
      await f.result(await f.associate(c, row.id));
    });
    nativeAttachmentTest(
      'reads only through the current message ACL after association',
      async () => {
        const f = getFixture();
        expect(await f.read(c, row.id)).toMatchObject({ ok: false, code: 'RESOURCE_UNAVAILABLE' });
        expect(await f.read(c, row.id, c.messageId)).toMatchObject({
          ok: true,
          sha256: row.sha256,
        });
        await hideHistory(f, c);
        expect(await f.read(c, row.id, c.messageId)).toMatchObject({
          ok: false,
          code: 'RESOURCE_UNAVAILABLE',
        });
      },
    );
  });
}
function registerIntegrations(getFixture: () => AttachmentsFixture): void {
  describe.each(['full_iframe', 'dialog_iframe'] as const)(
    'actual integrated association for %s',
    (purpose) => {
      let c: AttachmentScenario, row: UploadMetadata;
      nativeAttachmentSetup('matrix.integration.seed', async () => {
        const f = getFixture();
        c = await f.seed(purpose);
        f.workflows.enable(c);
        row = await f.workflows.upload(c);
      });
      nativeAttachmentTest(
        'uses the owning producer and rechecks current integration on replay',
        async () => {
          const f = getFixture(),
            key = randomUUID();
          const result = await f.workflows.associate(c, row.id, key);
          expect(result.messageId).toBe(c.messageId);
          f.baseFixture.owner.set(c.reference, {
            ...f.baseFixture.owner.state(c.reference),
            enabled: false,
          });
          await expect(f.workflows.associate(c, row.id, key)).rejects.toMatchObject({
            code: 'ACCESS_DENIED',
          });
          expect(await linkedMessages(f, c)).toBe(1);
          expect(await f.baseFixture.effects(c)).toBe(0);
        },
      );
    },
  );
}
export async function fencedMutation(
  f: AttachmentsFixture,
  c: AttachmentScenario,
  kind: 'revoked' | 'generation' | 'closed' | 'transfer',
): Promise<boolean> {
  const key = normalizeLocks(
    [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: c.auth.tenantId,
        resourceId: c.auth.tenantId,
        mode: 'exclusive',
      },
    ],
    c.auth.tenantId,
  )[0];
  if (!key) throw new Error('Missing actual lock key');
  const db = f.baseFixture.access.database.admin;
  const result = await db.query('SELECT pg_try_advisory_lock($1,$2) AS acquired', [
    key.first,
    key.second,
  ]);
  const acquired = z.object({ acquired: z.boolean() }).parse(result.rows[0]).acquired;
  if (!acquired) return false;
  try {
    await mutateAttachmentAuthority(f, c, kind);
  } finally {
    await db.query('SELECT pg_advisory_unlock($1,$2)', [key.first, key.second]);
  }
  return true;
}
function observeUpload(request: Promise<Response>) {
  return request.then(
    (response) => ({ ok: true as const, response }),
    (error: unknown) => ({ ok: false as const, error }),
  );
}
async function completedUpload(request: ReturnType<typeof observeUpload>): Promise<Response> {
  const outcome = await request;
  if (!outcome.ok) throw outcome.error;
  return outcome.response;
}
function registerRevokeFence(getFixture: () => AttachmentsFixture): void {
  for (const kind of ['revoked', 'generation'] as const) {
    nativeAttachmentTest(
      'serializes ' + kind + ' against file-write completion then denies old authority',
      async () => {
        const f = getFixture(),
          c = await f.seed();
        const control = f.control(c);
        await f.controlBarrier('barrier');
        const pending = observeUpload(f.upload(c, { control }));
        try {
          await f.controlBarrier('written');
          expect(await fencedMutation(f, c, kind)).toBe(false);
        } finally {
          try {
            await f.controlBarrier('release');
          } finally {
            await completedUpload(pending);
          }
        }
        expect((await f.result(await completedUpload(pending))).state).toBe('uploaded');
        expect(await fencedMutation(f, c, kind)).toBe(true);
        expect([401, 403, 404, 409]).toContain((await f.upload(c, { control })).status);
        expect(await f.rows(c)).toBe(1);
        expect(await f.baseFixture.effects(c)).toBe(0);
      },
    );
  }
}
function registerPrivatePaths(getFixture: () => AttachmentsFixture): void {
  nativeAttachmentTest(
    'refuses a tenant symlink and retains cleanup until the path is safe',
    async () => {
      const f = getFixture(),
        c = await f.seed();
      const target = join(f.storage.root, 'escape-' + randomUUID());
      const link = join(f.storage.root, c.auth.tenantId);
      await mkdir(target, { mode: 0o700 });
      await symlink(target, link);
      try {
        expect((await f.upload(c)).status).toBe(503);
        expect(await f.states(c)).toEqual(['cleanup']);
        expect(await readdir(target)).toEqual([]);
      } finally {
        await unlink(link);
        await rm(target, { recursive: true });
      }
      expect(await f.recover(c)).toMatchObject({ ok: true, cleaned: 1 });
      expect(await f.states(c)).toEqual(['failed']);
    },
  );
  nativeAttachmentTest('treats an absolute filename only as safe display metadata', async () => {
    const f = getFixture(),
      c = await f.seed();
    const result = await f.result(await f.upload(c, { filename: '/etc/passwd' }));
    expect(result.filename).toBe('_etc_passwd');
    expect(result).not.toHaveProperty('storageKey');
    expect(result).not.toHaveProperty('url');
  });
}
export function registerAttachmentMatrix(getFixture: () => AttachmentsFixture): void {
  registerPrivatePaths(getFixture);
  registerRoles(getFixture);
  registerDenials(getFixture);
  registerAssociationRace(getFixture);
  registerAttachedReads(getFixture);
  registerIntegrations(getFixture);
  registerRevokeFence(getFixture);
}

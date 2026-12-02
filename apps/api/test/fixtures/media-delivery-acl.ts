import { it, expect } from 'vitest';
import type { AttachmentsFixture } from './media-delivery.js';
import { uploaded, contentUrl, auth } from './media-delivery-matrix.js';

export function registerDeliveryAcl(get: () => AttachmentsFixture): void {
  registerRoles(get);
  registerDisabled(get);
  registerHistory(get);
}
function registerRoles(get: () => AttachmentsFixture): void {
  it.each([
    ['manager', false],
    ['supervisor', false],
    ['tenant_admin', false],
    ['tenant_admin', true],
  ] as const)(
    'current %s owner=%s may read own upload and authorized message',
    async (role, owner) => {
      const f = get(),
        value = await uploaded(f);
      await f.baseFixture.access.database.admin.query(
        'UPDATE identity.memberships SET role=$1,has_owner_grant=$2 WHERE tenant_id=$3 AND user_id=$4',
        [role, owner, value.context.auth.tenantId, value.context.auth.actorId],
      );
      const own = await fetch(contentUrl(value.path), { headers: auth(value.context) });
      expect(own.status).toBe(200);
      expect(new Uint8Array(await own.arrayBuffer())).toEqual(value.bytes);
      await f.result(await f.associate(value.context, value.row.id));
      const attached = await fetch(contentUrl(value.path, value.context.messageId), {
        headers: auth(value.context),
      });
      expect(attached.status).toBe(200);
      expect(new Uint8Array(await attached.arrayBuffer())).toEqual(value.bytes);
    },
    30000,
  );
}
function registerDisabled(get: () => AttachmentsFixture): void {
  it.each(['disabled', 'revision', 'suspended'] as const)(
    'current %s rejects old credential without metadata',
    async (kind) => {
      const f = get(),
        value = await uploaded(f),
        db = f.baseFixture.access.database.admin;
      const statements = {
        disabled: 'UPDATE identity.users SET enabled=false WHERE tenant_id=$1',
        revision:
          'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE tenant_id=$1',
        suspended:
          "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
      };
      await db.query(statements[kind], [value.context.auth.tenantId]);
      const response = await fetch(contentUrl(value.path), {
        headers: { ...auth(value.context), range: 'bytes=0-0' },
      });
      expect(kind === 'suspended' ? [404] : [401, 403]).toContain(response.status);
      expect(response.headers.get('content-range')).toBeNull();
      expect(response.headers.get('content-disposition')).toBeNull();
    },
    30000,
  );
}
function registerHistory(get: () => AttachmentsFixture): void {
  it.each(['current', 'historical'] as const)(
    '%s hidden group never inherits the other group access',
    async (kind) => {
      const f = get(),
        value = await uploaded(f),
        db = f.baseFixture.access.database.admin;
      await f.result(await f.associate(value.context, value.row.id));
      if (kind === 'current')
        await db.query('UPDATE messaging.subjects SET current_group_id=$2 WHERE tenant_id=$1', [
          value.context.auth.tenantId,
          value.context.hiddenGroupId,
        ]);
      else
        await db.query('UPDATE messaging.responsibilities SET group_id=$2 WHERE tenant_id=$1', [
          value.context.auth.tenantId,
          value.context.hiddenGroupId,
        ]);
      const response = await fetch(contentUrl(value.path, value.context.messageId), {
        headers: auth(value.context),
      });
      expect([403, 404]).toContain(response.status);
      expect(response.headers.get('content-range')).toBeNull();
      expect(response.headers.get('content-disposition')).toBeNull();
    },
    30000,
  );
  it('closed unavailable session and other user unattached upload are denied', async () => {
    const f = get(),
      value = await uploaded(f),
      db = f.baseFixture.access.database.admin;
    await db.query('UPDATE media.attachment_uploads SET uploader_id=$2 WHERE tenant_id=$1', [
      value.context.auth.tenantId,
      value.context.auth.targetId,
    ]);
    const other = await fetch(contentUrl(value.path), { headers: auth(value.context) });
    expect(other.status).toBe(404);
    await db.query(
      "UPDATE messaging.responsibilities SET ended_at=clock_timestamp(),close_reason='closed' WHERE tenant_id=$1",
      [value.context.auth.tenantId],
    );
    const closed = await fetch(contentUrl(value.path), { headers: auth(value.context) });
    expect([403, 404]).toContain(closed.status);
  }, 30000);
}

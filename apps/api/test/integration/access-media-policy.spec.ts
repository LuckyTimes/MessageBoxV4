import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openMediaPolicyFixture,
  type MediaPolicyFixture,
} from '../fixtures/access-media-policy.js';
let f: MediaPolicyFixture;
beforeAll(async () => {
  f = await openMediaPolicyFixture();
});
afterAll(async () => {
  await f.base.close();
});

it.each([
  ['full_iframe', 'media_upload'],
  ['dialog_iframe', 'media_upload'],
  ['full_iframe', 'media_attach'],
  ['dialog_iframe', 'media_attach'],
] as const)(
  'authorizes %s %s with actual owner facts and selected-empty independently of send',
  async (purpose, action) => {
    const c = await f.seed(purpose);
    await f.run(c, action, async (b) => {
      const permission = await f.authorize(b);
      expect((await f.gate.revalidate(b.scope, permission)).operation).toBe(action);
      expect(
        (await f.base.resources.revalidate(b.scope, b.authority.resourcePermission)).action,
      ).toBe(action);
      expect((await f.references.revalidate(b.scope, b.reference)).actorUserId).toBe(
        c.auth.actorId,
      );
      expect(
        (await f.base.resources.revalidate(b.scope, b.authority.resourcePermission)).action,
      ).toBe(action);
    });
    expect(await f.base.effects(c)).toBe(0);
  },
);
it.each(['manager', 'supervisor', 'tenant_admin'] as const)(
  'denies a non-owning %s even with current history visibility',
  async (role) => {
    const c = await f.seed();
    await f.base.access.database.admin.query(
      'UPDATE identity.memberships SET role=$1 WHERE tenant_id=$2 AND user_id=$3',
      [role, c.auth.tenantId, c.auth.actorId],
    );
    await f.base.access.database.admin.query(
      'UPDATE messaging.responsibilities SET owner_user_id=$1 WHERE tenant_id=$2',
      [c.auth.targetId, c.auth.tenantId],
    );
    await expect(f.run(c, 'media_upload', (b) => f.authorize(b))).rejects.toMatchObject({
      code: 'OWNERSHIP_CHANGED',
    });
  },
);
it.each(['missing', 'foreign', 'other-subject', 'hidden'] as const)(
  'denies media_attach to an exact %s message',
  async (kind) => {
    const c = await f.seed(),
      other = await f.seed();
    const [messageId] = await f.base.nestedIds(kind, c, other);
    if (!messageId) throw new Error('Missing synthetic ID');
    await expect(
      f.run({ ...c, messageId }, 'media_attach', (b) => f.authorize(b)),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    expect(await f.base.effects(c)).toBe(0);
  },
);
it.each([
  { method: 'GET' },
  { pathTemplate: '/api/v1/attachments' },
  { pathTemplate: '/api/v1/subjects/:subjectId/attachments?all=1' },
  { operation: 'unknown' },
  { attachmentIds: [randomUUID()] },
  { messageIds: [randomUUID()] },
])('rejects malformed upload operation/scope %j', async (patch) => {
  const c = await f.seed();
  await f.run(c, 'media_upload', async (b) => {
    const request = { ...b.request };
    Object.defineProperties(request, Object.getOwnPropertyDescriptors(patch));
    await expect(f.gate.authorize(b.scope, b.proof, request, b.authority)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('does not promote read/replay/mark-read or upload grants to attach permission', async () => {
  const c = await f.seed();
  await f.run(c, 'media_attach', async (b) => {
    const facts = await f.references.revalidate(b.scope, b.reference);
    const read = await f.base.resources.authorizeReplay(b.scope, b.context, facts.sessionResource, {
      expectedGeneration: 0,
    });
    await expect(
      f.gate.authorize(b.scope, b.proof, b.request, { ...b.authority, resourcePermission: read }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    const markRead = await f.base.resources.authorize(b.scope, b.context, facts.sessionResource, {
      action: 'mark_read',
      expectedSessionId: c.sessionId,
      expectedGeneration: 0,
      expectedAssignmentVersion: 0,
    });
    await expect(
      f.gate.authorize(b.scope, b.proof, b.request, {
        ...b.authority,
        resourcePermission: markRead,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    const upload = await f.base.resources.authorize(b.scope, b.context, facts.sessionResource, {
      action: 'media_upload',
      expectedSessionId: c.sessionId,
      expectedGeneration: 0,
      expectedAssignmentVersion: 0,
    });
    await expect(
      f.gate.authorize(b.scope, b.proof, b.request, { ...b.authority, resourcePermission: upload }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('refuses a genuine attach association reused for mark-read', async () => {
  const c = await f.seed();
  await f.run(c, 'media_attach', async (b) => {
    const facts = await f.references.revalidate(b.scope, b.reference);
    const resourcePermission = await f.base.resources.authorize(
      b.scope,
      b.context,
      facts.sessionResource,
      {
        action: 'mark_read',
        expectedSessionId: c.sessionId,
        expectedGeneration: 0,
        expectedAssignmentVersion: 0,
      },
    );
    await expect(
      f.gate.authorize(
        b.scope,
        b.proof,
        {
          ...b.request,
          operation: 'subject_mark_read',
          pathTemplate: '/api/v1/subjects/:id/read',
        },
        { ...b.authority, resourcePermission },
      ),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it.each([
  { integrationRevision: 2 },
  { mappingRevision: 2 },
  { scopeRevision: 2 },
  { enabled: false },
  { expiresAt: 0 },
  { subjectId: randomUUID() },
])('rejects media permission after owning scope changes %j', async (patch) => {
  const c = await f.seed();
  await f.run(c, 'media_attach', async (b) => {
    const permission = await f.authorize(b);
    f.base.owner.set(c.reference, { ...f.base.owner.state(c.reference), ...patch });
    await expect(f.gate.revalidate(b.scope, permission)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it.each([
  'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1',
  'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
  'DELETE FROM access.user_groups WHERE tenant_id=$1',
  'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1',
  'UPDATE messaging.subjects SET assignment_version=assignment_version+1 WHERE tenant_id=$1',
  "UPDATE messaging.responsibilities SET ended_at=now(),close_reason='closed' WHERE tenant_id=$1",
])(
  'rechecks media after an awaited owning read and rejects changed DB authority: %s',
  async (query) => {
    const c = await f.seed();
    await expect(
      f.run(c, 'media_attach', async (b) => {
        f.base.owner.hook = async () => {
          await f.base.access.database.admin.query(query, [c.auth.tenantId]);
        };
        return f.authorize(b);
      }),
    ).rejects.toThrow();
    expect(await f.base.effects(c)).toBe(0);
  },
);
it('rejects forged, cross-scope and expired media grants', async () => {
  const c = await f.seed();
  const captured = await f.run(c, 'media_upload', async (b) => {
    await expect(
      f.gate.authorize(b.scope, b.proof, b.request, { ...b.authority, associationProof: {} }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    const permission = await f.authorize(b);
    await expect(f.gate.revalidate({ ...b.scope }, permission)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    return { scope: b.scope, permission };
  });
  await expect(f.gate.revalidate(captured.scope, captured.permission)).rejects.toThrow();
});
it('propagates unavailable owner and never produces a media grant', async () => {
  const c = await f.seed();
  await f.run(c, 'media_upload', async (b) => {
    f.base.owner.hook = () => Promise.reject(new Error('Synthetic owner unavailable'));
    await expect(f.authorize(b)).rejects.toThrow('Synthetic owner unavailable');
  });
});
it('requires fresh authority after the external-I/O transaction boundary', async () => {
  const c = await f.seed();
  const captured = await f.run(c, 'media_upload', async (b) => ({
    scope: b.scope,
    permission: await f.authorize(b),
  }));
  await f.base.access.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
    [c.auth.tenantId],
  );
  await expect(f.gate.revalidate(captured.scope, captured.permission)).rejects.toThrow();
  await expect(f.run(c, 'media_upload', (b) => f.authorize(b))).rejects.toThrow();
  expect(await f.base.effects(c)).toBe(0);
});

it('orders a media admission before a conflicting revoke and forbids the next admission', async () => {
  const c = await f.seed();
  const tenantId = c.auth.tenantId;
  const [key] = normalizeLocks(
    [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode: 'exclusive',
      },
    ],
    tenantId,
  );
  if (!key) throw new Error('Missing actual authority fence');
  const db = f.base.access.database.admin;
  let effects = 0;
  await f.run(c, 'media_upload', async (b) => {
    const permission = await f.authorize(b);
    const attempted = await db.query<{ acquired: boolean }>(
      'SELECT pg_try_advisory_lock($1,$2) AS acquired',
      [key.first, key.second],
    );
    expect(attempted.rows[0]?.acquired).toBe(false);
    const witness = await db.query<{ mode: string; different: boolean }>(
      "SELECT mode,pid<>pg_backend_pid() AS different FROM pg_locks WHERE locktype='advisory' AND granted AND classid=$1::oid AND objid=$2::oid AND objsubid=2",
      [key.first >>> 0, key.second >>> 0],
    );
    expect(witness.rows).toContainEqual({ mode: 'ShareLock', different: true });
    await f.gate.revalidate(b.scope, permission);
    effects++;
  });
  await db.query('SELECT pg_advisory_lock($1,$2)', [key.first, key.second]);
  try {
    await db.query('UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1', [
      tenantId,
    ]);
  } finally {
    const released = await db.query<{ released: boolean }>(
      'SELECT pg_advisory_unlock($1,$2) AS released',
      [key.first, key.second],
    );
    expect(released.rows[0]?.released).toBe(true);
  }
  await expect(
    f.run(c, 'media_upload', async (b) => {
      await f.authorize(b);
      effects++;
    }),
  ).rejects.toThrow();
  expect(effects).toBe(1);
});

it.each([
  'UPDATE messaging.subjects SET current_group_id=$2 WHERE tenant_id=$1',
  'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1 AND $2::uuid IS NOT NULL',
])(
  'does not turn historical visibility or archived ownership into upload permission: %s',
  async (query) => {
    const c = await f.seed();
    await f.base.access.database.admin.query(query, [c.auth.tenantId, c.hiddenGroupId]);
    await expect(f.run(c, 'media_upload', (b) => f.authorize(b))).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  },
);

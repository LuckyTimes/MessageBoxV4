import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createIntegrationScopeAuthority } from '../fixtures/integration-scope-authority.js';
import { AccessDeniedError } from '../../src/modules/access/application/access-policy.js';
import {
  openIntegrationFixture,
  type IntegrationFixture,
  type IntegrationBound,
  type IntegrationScenario,
} from '../fixtures/integration-scope.js';
let fixture: IntegrationFixture;
beforeAll(async () => {
  fixture = await openIntegrationFixture();
});
afterAll(async () => {
  await fixture.close();
});
async function authorize(bound: IntegrationBound): Promise<object> {
  return fixture.gate.authorize(bound.scope, bound.proof, bound.request, bound.authority);
}
async function replaceState(record: IntegrationScenario, patch: object): Promise<void> {
  await Promise.resolve();
  fixture.owner.set(record.reference, { ...fixture.owner.state(record.reference), ...patch });
}
it.each(['full_iframe', 'dialog_iframe'] as const)(
  'intersects registered synthetic %s restrictions with actual SQL read/session/association proofs',
  async (purpose) => {
    const record = await fixture.seed(purpose);
    await fixture.run(record, async (bound) => {
      const permission = await authorize(bound);
      const checked = await fixture.gate.revalidate(bound.scope, permission);
      expect(checked.actorUserId).toBe(record.auth.actorId);
      expect(checked.operation).toBe('subject_mark_read');
      expect(Object.isFrozen(checked.integration.allowedOperations)).toBe(true);
    });
    expect(await fixture.effects(record)).toBe(0);
  },
);
it('keeps replay separate and never promotes its resource permission to mark-read', async () => {
  const record = await fixture.seed();
  await fixture.run(
    record,
    async (bound) => {
      const permission = await authorize(bound);
      expect((await fixture.gate.revalidate(bound.scope, permission)).operation).toBe(
        'session_replay',
      );
      await expect(
        fixture.gate.authorize(
          bound.scope,
          bound.proof,
          {
            ...bound.request,
            operation: 'subject_mark_read',
            method: 'POST',
            pathTemplate: '/api/v1/subjects/:id/read',
            messageIds: [record.messageId],
          },
          bound.authority,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    },
    true,
  );
  expect(await fixture.effects(record)).toBe(0);
});
it.each([
  { integrationRevision: 2 },
  { mappingRevision: 2 },
  { sessionRevision: 2 },
  { scopeRevision: 2 },
  { lineageGeneration: 2 },
  { lineageId: 'changed' },
  { enabled: false },
  { expiresAt: 0 },
  { purpose: 'full_iframe' },
  { allowedOperations: [] },
])(
  'refuses a changed owning integration state %j instead of renewing the old proof',
  async (patch) => {
    const record = await fixture.seed();
    await fixture.run(record, async (bound) => {
      const permission = await authorize(bound);
      await replaceState(record, patch);
      await expect(fixture.gate.revalidate(bound.scope, permission)).rejects.toMatchObject({
        code: 'ACCESS_DENIED',
      });
    });
    expect(await fixture.effects(record)).toBe(0);
  },
);
it.each([
  { method: 'GET' },
  { pathTemplate: '/api/v1/subjects/:id/read?all=1' },
  { pathTemplate: '/api/v1/subjects/:id/read/extra' },
  { operation: 'toString' },
  { operation: '__proto__' },
  { operation: 'subject_delete' },
  { attachmentIds: [randomUUID()] },
  { conversationIds: [randomUUID()] },
])('denies unregistered method path and operation %j', async (patch) => {
  const record = await fixture.seed();
  await fixture.run(record, async (bound) => {
    const request = { ...bound.request };
    Object.defineProperties(request, Object.getOwnPropertyDescriptors(patch));
    await expect(
      fixture.gate.authorize(bound.scope, bound.proof, request, bound.authority),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
  expect(await fixture.effects(record)).toBe(0);
});
it.each([{ mappedUserId: randomUUID() }, { subjectId: randomUUID() }])(
  'denies a genuine integration proof bound to a different actor or dialog %j',
  async (patch) => {
    const record = await fixture.seed();
    await replaceState(record, patch);
    await fixture.run(record, async (bound) => {
      await expect(authorize(bound)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    });
    expect(await fixture.effects(record)).toBe(0);
  },
);
it('does not accept unregistered or caller reconstructed producer and authority objects', async () => {
  const record = await fixture.seed();
  const unregistered = createIntegrationScopeAuthority(fixture.access, fixture.resources);
  await fixture.run(record, async (bound) => {
    await expect(
      unregistered.authorize(bound.scope, {}, bound.request, bound.authority),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    await expect(
      fixture.gate.authorize(bound.scope, { ...bound.proof }, bound.request, bound.authority),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      fixture.gate.authorize(bound.scope, bound.proof, bound.request, {
        ...bound.authority,
        readPlan: {},
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      fixture.gate.authorize(bound.scope, bound.proof, bound.request, {
        ...bound.authority,
        associationProof: {},
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    expect(() => {
      fixture.gate.registerProducer(fixture.owner);
    }).toThrow(AccessDeniedError);
  });
  expect(await fixture.effects(record)).toBe(0);
});
it('binds permissions to the exact live scope and latest owning proof', async () => {
  const record = await fixture.seed();
  const captured = await fixture.run(record, async (bound) => {
    const permission = await authorize(bound);
    await expect(fixture.gate.revalidate({ ...bound.scope }, permission)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    await expect(fixture.gate.revalidate(bound.scope, { ...permission })).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    fixture.owner.issue(bound.scope, record.reference);
    await expect(fixture.gate.revalidate(bound.scope, permission)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    return { scope: bound.scope, permission };
  });
  await expect(fixture.gate.revalidate(captured.scope, captured.permission)).rejects.toThrow();
  expect(await fixture.effects(record)).toBe(0);
});
it.each([
  'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE tenant_id=$1',
  'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1',
  'UPDATE identity.users SET enabled=false WHERE tenant_id=$1',
  'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
  "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1",
  'DELETE FROM access.user_groups WHERE tenant_id=$1',
])('revalidates actual DB authority after the owning integration await: %s', async (sql) => {
  const record = await fixture.seed();
  await expect(
    fixture.run(record, async (bound) => {
      fixture.owner.hook = async () => {
        await fixture.access.database.admin.query(sql, [record.auth.tenantId]);
      };
      await authorize(bound);
    }),
  ).rejects.toThrow();
  expect(await fixture.effects(record)).toBe(0);
});
it('captures request IDs before awaiting the fixed owning producer', async () => {
  const record = await fixture.seed();
  await fixture.run(record, async (bound) => {
    const messageIds = [record.messageId];
    const request = { ...bound.request, messageIds };
    fixture.owner.hook = async () => {
      await Promise.resolve();
      messageIds[0] = randomUUID();
      request.subjectId = randomUUID();
    };
    const permission = await fixture.gate.authorize(
      bound.scope,
      bound.proof,
      request,
      bound.authority,
    );
    expect((await fixture.gate.revalidate(bound.scope, permission)).subjectId).toBe(
      record.subjectId,
    );
  });
  expect(await fixture.effects(record)).toBe(0);
});
it('propagates an owning dependency failure instead of treating it as an empty allowlist', async () => {
  const record = await fixture.seed();
  await fixture.run(record, async (bound) => {
    fixture.owner.hook = () => Promise.reject(new Error('Synthetic owner unavailable'));
    await expect(authorize(bound)).rejects.toThrow('Synthetic owner unavailable');
  });
  expect(await fixture.effects(record)).toBe(0);
});
it('keeps unchanged owning facts and refuses changed facts after the final integration lookup', async () => {
  const record = await fixture.seed();
  await fixture.run(record, async (bound) => {
    const permission = await authorize(bound);
    await fixture.repository.load(bound.scope, record.subjectId);
    expect(await fixture.gate.revalidate(bound.scope, permission)).toMatchObject({
      subjectId: record.subjectId,
    });

    fixture.owner.hook = () => {
      fixture.owner.hook = async () => {
        const db = fixture.access.services.database.resolve(bound.scope, {
          tenantId: record.auth.tenantId,
          actorId: record.auth.actorId,
        });
        await db.execute(sql`
          UPDATE messaging.subjects SET version = version + 1
          WHERE tenant_id = ${record.auth.tenantId} AND id = ${record.subjectId}
        `);
        await fixture.repository.load(bound.scope, record.subjectId);
      };
      return Promise.resolve();
    };
    await expect(fixture.gate.revalidate(bound.scope, permission)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
  expect(await fixture.effects(record)).toBe(0);
});
it('refuses an integration proof superseded during the last resource revalidation', async () => {
  const record = await fixture.seed();
  await fixture.run(record, async (bound) => {
    const original = fixture.resources.revalidate.bind(fixture.resources);
    const spy = vi.spyOn(fixture.resources, 'revalidate');
    spy.mockImplementation(async (scope, proof) => {
      const checked = await original(scope, proof);
      fixture.owner.issue(scope, record.reference);
      return checked;
    });
    await expect(authorize(bound)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    spy.mockRestore();
  });
  expect(await fixture.effects(record)).toBe(0);
});
it.each(['missing', 'foreign', 'other-subject', 'hidden'] as const)(
  'uses the actual message repository to refuse %s nested IDs before effects',
  async (kind) => {
    const record = await fixture.seed('full_iframe');
    const other = await fixture.seed();
    const ids = await fixture.nestedIds(kind, record, other);
    await fixture.run(record, async (bound) => {
      await expect(fixture.association(record, bound, ids)).rejects.toMatchObject({
        code: 'RESOURCE_UNAVAILABLE',
      });
      await expect(
        fixture.gate.authorize(
          bound.scope,
          bound.proof,
          {
            ...bound.request,
            messageIds: ids,
          },
          bound.authority,
        ),
      ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
    });
    expect(await fixture.effects(record)).toBe(0);
  },
);

it('refuses call media from a generic integration allowlist and mutation proof', async () => {
  const record = await fixture.seed();
  const pathTemplate = '/api/v1/calls/media/ticket';
  const route = { operation: 'call_media', method: 'POST', pathTemplate };
  await replaceState(record, { allowedOperations: [route] });
  await fixture.run(record, async (bound) => {
    const request = Object.assign({ ...bound.request, messageIds: [] }, route);
    await expect(
      fixture.gate.authorize(bound.scope, bound.proof, request, bound.authority),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});

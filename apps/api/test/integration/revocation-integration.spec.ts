import { afterAll, beforeAll, expect, it } from 'vitest';
import type { IntegrationRevocationState } from '#modules/access';
import { revocationUses } from '../../src/modules/access/domain/revocation.js';
import {
  openIntegrationRevocationFixture,
  type IntegrationRevocationFixture,
} from '../fixtures/revocation-integration.js';

let f: IntegrationRevocationFixture;
beforeAll(async () => {
  f = await openIntegrationRevocationFixture();
}, 30000);
afterAll(async () => {
  await f.close();
}, 30000);

it.each(revocationUses)(
  'checks full-purpose current authority for %s in a fresh genuine scope',
  async (use) => {
    const s = await f.seed();
    const continuation = await f.capture(s, use);
    const current = await f.checkpoint(s, continuation, use);
    expect(current).toMatchObject({
      tenantId: s.local.tenantId,
      actorUserId: s.local.actorId,
      use,
    });
    expect(current.integration.integrationRevision).toBe(0);
    expect(Object.isFrozen(current)).toBe(true);
    expect(Object.isFrozen(current.integration)).toBe(true);
    expect(Object.keys(continuation)).toEqual([]);
  },
);
it.each(revocationUses)(
  'checks dialog-purpose restriction without expanding scope for %s',
  async (use) => {
    const s = await f.seed('dialog_iframe');
    const continuation = await f.capture(s, use);
    const current = await f.checkpoint(s, continuation, use);
    expect(current.integration).toMatchObject({
      authKind: 'dialog_iframe',
      scopeSubjectId: f.owner.state(s.context).scopeSubjectId,
    });
  },
);
it.each([
  'integrationRevision',
  'keyRevision',
  'mappingRevision',
  'sessionRevision',
  'scopeRevision',
  'lineageGeneration',
] as const)('rejects changed %s while B remains usable', async (field) => {
  const a = await f.seed(),
    b = await f.seed();
  const old = await f.capture(a),
    independent = await f.capture(b);
  await f.change(a, { [field]: 1 });
  await expect(f.checkpoint(a, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect((await f.checkpoint(b, independent)).tenantId).toBe(b.local.tenantId);
  expect((await f.checkpoint(a, await f.capture(a))).integration[field]).toBe(1);
});
it.each(['integrationId', 'mappingId', 'sessionId', 'lineageId', 'scopeSubjectId'] as const)(
  'rejects rebinding %s even if a caller retains the same continuation',
  async (field) => {
    const s = await f.seed('dialog_iframe');
    const old = await f.capture(s);
    await f.change(s, { [field]: 'replacement' });
    await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  },
);
it.each([
  { integrationRevision: -1 },
  { keyRevision: 0.5 },
  { scopeRevision: Number.NaN },
  { mappingRevision: Number.MAX_SAFE_INTEGER + 1 },
  { integrationId: '' },
  { scopeSubjectId: 'unexpected-full-subject' },
] satisfies Partial<IntegrationRevocationState>[])(
  'rejects malformed owner facts %#',
  async (patch) => {
    const s = await f.seed();
    await f.change(s, patch);
    await expect(f.capture(s)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  },
);
it('does not revive old authority after disable then re-enable with a new epoch', async () => {
  const s = await f.seed(),
    old = await f.capture(s);
  await f.change(s, { enabled: false });
  await expect(f.capture(s)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  await f.change(s, { enabled: true, integrationRevision: 1 });
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect((await f.checkpoint(s, await f.capture(s))).integration.enabled).toBe(true);
});
it('rejects copied contexts and browser-shaped facts despite valid independent local admission', async () => {
  const s = await f.seed();
  await f.run(s, async (scope) => {
    await expect(f.facade.capture(scope, { ...s.context }, 'http_read')).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    await expect(
      f.facade.capture(scope, f.owner.state(s.context), 'http_read'),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('rejects foreign tenant and actor original contexts without cookie fallback', async () => {
  const a = await f.seed(),
    b = await f.seed();
  await f.run(b, async (scope) => {
    await expect(f.facade.capture(scope, a.context, 'media')).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
  await f.change(a, { actorUserId: a.local.targetId });
  await expect(f.capture(a)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects copied and foreign-instance continuations including a restarted adapter', async () => {
  const s = await f.seed(),
    old = await f.capture(s);
  await expect(f.checkpoint(s, { ...old })).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  await f.run(s, async (scope) => {
    await expect(f.newFacade().checkpoint(scope, old, 'http_read')).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('requires an active genuine scope and retires a continuation tested with a closed scope', async () => {
  const s = await f.seed();
  const saved = await f.run(s, async (scope) => {
    await expect(f.facade.capture({ ...scope }, s.context, 'http_read')).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
    return { scope, old: await f.facade.capture(scope, s.context, 'http_read') };
  });
  await expect(f.facade.checkpoint(saved.scope, saved.old, 'http_read')).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
  await expect(f.checkpoint(s, saved.old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects use substitution and keeps explicit retirement terminal and idempotent', async () => {
  const s = await f.seed(),
    old = await f.capture(s);
  await expect(f.checkpoint(s, old, 'job_dispatch')).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  const fresh = await f.capture(s);
  f.facade.retire(fresh);
  f.facade.retire(fresh);
  await expect(f.checkpoint(s, fresh)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects replacement registration and fails closed without a producer', async () => {
  const s = await f.seed();
  expect(() => {
    f.facade.registerProducer(f.owner);
  }).toThrow();
  await f.run(s, async (scope) => {
    await expect(f.newFacade(false).capture(scope, s.context, 'http_read')).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
  });
});
it('rejects owner context tombstone and remains terminal after owner outage', async () => {
  const s = await f.seed(),
    old = await f.capture(s);
  f.owner.unavailable = true;
  try {
    await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  } finally {
    f.owner.unavailable = false;
  }
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  const fresh = await f.capture(s);
  f.owner.revoke(s.context);
  await expect(f.checkpoint(s, fresh)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects a changed full/dialog purpose without upgrading the old restriction', async () => {
  const s = await f.seed('dialog_iframe'),
    old = await f.capture(s);
  await f.change(s, { authKind: 'full_iframe', scopeSubjectId: null });
  await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it.each(['user', 'membership', 'workspace', 'access', 'auth'] as const)(
  'rechecks actual owning PostgreSQL %s facts inside the current T10 scope',
  async (kind) => {
    const s = await f.seed(),
      old = await f.capture(s);
    await f.localFault(s, kind, async (scope) => {
      await expect(f.facade.checkpoint(scope, old, 'http_read')).rejects.toBeDefined();
    });
    await expect(f.checkpoint(s, old)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  },
);

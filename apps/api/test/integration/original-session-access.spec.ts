import { expect, it } from 'vitest';
import { originalAccessSuite } from '../fixtures/original-session-access-state.js';
const suite = originalAccessSuite();
const { setup, absent } = suite;
it.each(['manager', 'tenant_admin', 'supervisor'] as const)(
  'authorizes original background send for current %s through production composition',
  async (role) => {
    const input = await setup(role);
    expect(await suite.production.start({ op: 'run', ...input }).done).toMatchObject({
      ok: true,
      value: {
        purpose: 'original_session_background',
        tenantId: input.s.tenantId,
        actorUserId: input.s.actorId,
        accountId: input.request.accountId,
      },
    });
  },
);
it.each(['local_cookie', 'full_iframe', 'dialog_iframe', 'platform'])(
  'never relabels original handle as %s',
  async (purpose) => {
    const input = await setup();
    expect(await suite.production.start({ op: 'run', ...input, purpose }).done).toMatchObject({
      ok: false,
    });
    await absent(input);
  },
);
it.each([
  'projection',
  'administration',
  'read',
  'session',
  'candidates',
  'fake-resource',
  'fake-context',
  'clone-permission',
  'clone-scope',
])('denies %s privilege or capability substitution', async (guard) => {
  const input = await setup();
  expect(await suite.production.start({ op: 'run', ...input, guard }).done).toMatchObject({
    ok: false,
  });
  await absent(input);
});
it.each(['plain', 'clone'])(
  'rejects %s original handles in real production admission',
  async (kind) => {
    const input = await setup();
    const run = suite.production.start({ op: 'run', ...input, kind });
    expect(await run.done).toMatchObject({ ok: false });
    expect(run.worked()).toBe(false);
  },
);
it('rejects integrity forgery before Access or user work', async () => {
  const input = await setup();
  if (typeof input.reference !== 'object' || !input.reference) throw new Error('Missing reference');
  const run = suite.production.start({
    op: 'run',
    ...input,
    reference: { ...input.reference, integrity: '0'.repeat(64) },
  });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it('rejects missing legacy provenance', async () => {
  const input = await setup();
  const run = suite.production.start({ op: 'run', ...input, reference: undefined });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it('rejects borrowed cross-tenant original proof', async () => {
  const input = await setup(),
    other = await setup();
  const run = suite.production.start({ op: 'run', ...input, s: other.s });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it.each(['noLocks', 'noAccountLock', 'noSubjectLock'])('requires %s live fence', async (field) => {
  const input = await setup();
  expect(await suite.production.start({ op: 'run', ...input, [field]: true }).done).toMatchObject({
    ok: false,
  });
  await absent(input);
});
it('preserves genuine cookie projection and rejects its use as background', async () => {
  const input = await setup();
  expect(
    await suite.production.start({ op: 'run', ...input, kind: 'cookie', guard: 'projection' }).done,
  ).toMatchObject({ ok: true, value: { role: 'manager' } });
  expect(
    await suite.production.start({
      op: 'run',
      ...input,
      kind: 'cookie',
      purpose: 'original_session_background',
    }).done,
  ).toMatchObject({ ok: false });
  expect(await suite.production.start({ op: 'run', ...input, kind: 'cookie' }).done).toMatchObject({
    ok: false,
  });
});

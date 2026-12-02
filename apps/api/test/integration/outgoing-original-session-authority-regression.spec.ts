import { z } from 'zod';
import { expect, it } from 'vitest';
import { MessageBoxChannelConsentResponse } from '@app/contracts';
import { originSuite } from '../fixtures/outgoing-origin-fixture.js';
import { registerOutgoingAuthorityCases } from '../fixtures/outgoing-native-authority-cases.js';

const current = originSuite(true);
it('AUTHORITY-002 missing and invalid CSRF each deny403', async () => {
  const c = current(),
    headers = c.f.client.headers(c.actor);
  delete headers['x-csrf-token'];
  await c.denied(
    await c.track(c.f.client.raw('messages', JSON.stringify(c.request), headers)),
    403,
  );
  await c.denied(
    await c.track(
      c.f.client.raw('messages', JSON.stringify(c.request), {
        ...headers,
        'x-csrf-token': 'invalid',
      }),
    ),
    403,
  );
  await c.unchanged();
});
it('AUTHORITY-005 foreign tenant subject/route IDs deny404 without either tenant effects', async () => {
  const c = current(),
    other = await c.f.command(c.f.principals.foreign);
  const scope = c.f.state.scope(
    c.f.principals.foreign.tenantId,
    c.f.principals.foreign.actorId,
    other,
  );
  const before = await c.f.state.counts(scope);
  await c.denied(await c.send(other), 404);
  await c.unchanged();
  expect(await c.f.state.counts(scope)).toEqual(before);
});
it('AUTHORITY-006 genuinely closed session cannot authorize new send', async () => {
  const c = current();
  expect((await c.f.session(c.actor, c.request.subject_id, 'close')).status).toBe(200);
  const state = await c.f.current(c.actor, c.request.subject_id);
  expect(state.responsibility?.state).not.toBe('active');
  c.command = {
    ...c.request,
    expected_version: state.subject_version,
    expected_assignment_version: state.assignment_version,
  };
  await c.baseline();
  await c.denied(await c.send(), 409);
  await c.unchanged();
});
it('AUTHORITY-007 genuine takeover makes other owner unable to send', async () => {
  const c = current();
  expect(
    (await c.f.session(c.f.principals.operator, c.request.subject_id, 'takeover')).status,
  ).toBe(200);
  await c.refresh();
  await c.baseline();
  await c.denied(await c.send(), 409);
  await c.unchanged();
});
it.each([
  { id: 'AUTHORITY-008', field: 'expected_version' },
  { id: 'AUTHORITY-009', field: 'expected_assignment_version' },
  { id: 'AUTHORITY-010', field: 'dialog_generation' },
] as const)('$id stale original request counter denies409', async (row) => {
  const c = current();
  await c.denied(await c.send({ ...c.request, [row.field]: c.request[row.field] + 1 }), 409);
  await c.unchanged();
});
it('AUTHORITY-011 selected-empty policy denies even current tenant admin', async () => {
  const c = current();
  await c.initialize(c.f.principals.admin);
  await c.selected([]);
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it('AUTHORITY-012 selected account outside explicit policy denies', async () => {
  const c = current();
  await c.selected([c.f.seed.history.account(c.actor, 1)]);
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it.each<
  Readonly<{
    id: string;
    kind: 'account-enabled' | 'account-connected' | 'account-archived';
  }>
>([
  { id: 'AUTHORITY-013', kind: 'account-enabled' },
  { id: 'AUTHORITY-014', kind: 'account-connected' },
] as const)('$id selected account current facts deny new send', async (row) => {
  const c = current();
  await c.setting(row.kind, c.request.account_id, row.kind === 'account-archived');
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it('AUTHORITY-015 acknowledgement requirement rejects missing consent', async () => {
  const c = current();
  await c.setting('requires-ack', c.request.subject_id, true);
  await c.denied(await c.send(), 409);
  await c.unchanged();
});
it('AUTHORITY-016 superseded genuine consent cannot authorize new send', async () => {
  const c = current();
  await c.setting('requires-ack', c.request.subject_id, true);
  const first = await c.f.consent(c.actor, c.request);
  expect(first.status).toBe(200);
  const consent = MessageBoxChannelConsentResponse.parse(await first.json());
  expect((await c.f.consent(c.actor, c.request)).status).toBe(200);
  await c.baseline();
  await c.denied(
    await c.send({
      ...c.request,
      consent_id: consent.consent_id,
      consent_version: consent.consent_version,
    }),
    409,
  );
  await c.unchanged();
});
it.each([
  { id: 'AUTHORITY-035', kind: 'user-enabled' },
  { id: 'AUTHORITY-037', kind: 'membership-enabled' },
] as const)('$id current identity disabled denies401', async (row) => {
  const c = current();
  await c.setting(row.kind, c.actor.actorId, false);
  await c.denied(await c.send(), 401);
  await c.unchanged();
});
it('AUTHORITY-036 inactive workspace denies without mutation', async () => {
  const c = current();
  const before = await c.f.state.admin.query(
    'SELECT state FROM workspaces.workspaces WHERE id=$1',
    [c.actor.tenantId],
  );
  expect(z.object({ state: z.string() }).parse(before.rows[0]).state).toBe('active');
  c.restores.push(() => c.f.state.workspace(c.actor.tenantId, true));
  await c.f.state.workspace(c.actor.tenantId, false);
  await c.denied(await c.send(), 404);
  await c.unchanged();
});
it('AUTHORITY-038 synthetic admin-to-manager role downgrade loses access without group grant', async () => {
  const c = current();
  const before = await c.f.state.admin.query(
    'SELECT role,has_owner_grant AS owner FROM identity.memberships WHERE tenant_id=$1 AND user_id=$2',
    [c.actor.tenantId, c.actor.actorId],
  );
  expect(z.object({ role: z.string(), owner: z.boolean() }).parse(before.rows[0])).toEqual({
    role: 'manager',
    owner: false,
  });
  c.restores.push(() => c.f.state.role(c.actor.tenantId, c.actor.actorId, 'manager'));
  await c.f.state.role(c.actor.tenantId, c.actor.actorId, 'tenant_admin');
  await c.groups([]);
  await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  await c.f.state.role(c.actor.tenantId, c.actor.actorId, 'manager');
  await c.denied(await c.send({ ...c.request, idempotency_key: crypto.randomUUID() }), 404);
  await c.unchanged();
});
registerOutgoingAuthorityCases(current);
it('COMMAND-023 ordinary100kb parser preserves current safe413 rejection', async () => {
  const c = current();
  await c.denied(
    await c.track(c.f.client.post(c.actor, 'contacts', { display_name: 'x'.repeat(102401) })),
    413,
  );
  await c.unchanged();
});

import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import type { BindingSubject } from '../fixtures/binding-seed.js';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it.each(['manager', 'supervisor', 'tenant_admin'] as const)(
  'binds same-group existing contact for %s without claiming it',
  async (role) => {
    const s = await f.seed({ actorRole: role }),
      source = await f.seedState.subject(s),
      target = await f.seedState.subject(s, { kind: 'contact' });
    const response = await f.post(s, source, f.payload(source, target)),
      result = await f.bound(response);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(result).toMatchObject({
      status: 'bound',
      outcome: {
        conversation_id: source.conversationId,
        target_subject_id: target.id,
        target_version: 1,
      },
      current: { subject_id: target.id, dialog_generation: 8, responsibility: { state: 'none' } },
    });
    expect(await f.state.subject(s.tenantId, source.id)).toMatchObject({
      version: 1,
      assignment_version: 1,
      dialog_generation: 8,
      requires_send_acknowledgement: true,
    });
    expect(await f.state.rows(s.tenantId, 'messaging.responsibilities')).toEqual([]);
  },
);
it.each(['manager', 'supervisor', 'tenant_admin'] as const)(
  'creates exact NULL-group contact and reconciles after source ACL loss for %s',
  async (role) => {
    const s = await f.seed({ actorRole: role }),
      source = await f.seedState.subject(s, { groupId: null });
    const body = f.payload(source, null),
      first = await f.bound(await f.post(s, source, body));
    await expectBindingAudit(s, source, 'conversation.bind');
    expect(first.status).toBe('bound');
    if (first.status !== 'bound') throw new Error('Expected own target projection');
    expect(Object.keys(first.outcome).sort()).toEqual([
      'conversation_id',
      'target_subject_id',
      'target_version',
    ]);
    expect(first.current).toMatchObject({
      current_group_id: null,
      dialog_generation: 1,
      responsibility: { state: 'none' },
    });
    const before = await f.state.snapshot(s.tenantId);
    const replay = await f.bound(await f.post(s, source, body));
    expect(replay).toEqual(first);
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
    expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(1);
  },
);
it.each(['manager', 'supervisor'] as const)(
  'denies contact rebind for %s even in both groups',
  async (role) => {
    const s = await f.seed({ actorRole: role }),
      source = await f.seedState.subject(s, { kind: 'contact' }),
      target = await f.seedState.subject(s, { kind: 'contact' });
    await f.access.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), s.tenantId, s.actorId, s.groupIds[1]],
    );
    const before = await f.state.snapshot(s.tenantId);
    await f.error(await f.post(s, source, f.payload(source, target)), 403, 'ACCESS_DENIED');
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
it.each(['manager', 'supervisor'] as const)(
  'denies cross-group initial bind for dual-group %s',
  async (role) => {
    const s = await f.seed({ actorRole: role });
    await f.access.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), s.tenantId, s.actorId, s.groupIds[1]],
    );
    const source = await f.seedState.subject(s),
      target = await f.seedState.subject(s, { kind: 'contact', groupId: s.groupIds[1] });
    const before = await f.state.snapshot(s.tenantId);
    await f.error(await f.post(s, source, f.payload(source, target)), 403, 'ACCESS_DENIED');
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
it.each(['rebind', 'cross-group'] as const)(
  'allows tenant admin %s with one durable provenance outcome',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s, {
        kind: mode === 'rebind' ? 'contact' : 'conversation',
      });
    const target = await f.seedState.subject(s, {
      kind: 'contact',
      groupId: mode === 'cross-group' ? s.groupIds[1] : source.groupId,
    });
    expect((await f.bound(await f.post(s, source, f.payload(source, target)))).status).toBe(
      'bound',
    );
    const commands = await f.state.rows(s.tenantId, 'messaging.dialog_commands');
    expect(commands).toHaveLength(1);
    expect(commands).toMatchObject([
      {
        operation: 'bind:' + source.conversationId,
        result: { kind: 'binding', sourceSubjectId: source.id, subjectId: target.id },
      },
    ]);
    expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(2);
    await expectBindingAudit(
      s,
      source,
      mode === 'rebind' ? 'conversation.rebind' : 'conversation.bind',
    );
  },
);
it.each([
  ['expected_source_version', 'VERSION_CONFLICT'],
  ['expected_source_assignment_version', 'ASSIGNMENT_CONFLICT'],
  ['expected_source_generation', 'GENERATION_CONFLICT'],
] as const)('rolls back new contact for stale source %s', async (field, code) => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    before = await f.state.snapshot(s.tenantId);
  await f.error(await f.post(s, source, f.payload(source, null, { [field]: 42 })), 409, code);
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it.each([
  ['expected_version', 'VERSION_CONFLICT'],
  ['expected_assignment_version', 'ASSIGNMENT_CONFLICT'],
  ['expected_generation', 'GENERATION_CONFLICT'],
] as const)('rejects stale existing target %s atomically', async (field, code) => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    target = await f.seedState.subject(s, { kind: 'contact' });
  const body = f.payload(source, target, {
    target: {
      kind: 'existing',
      contact_id: target.id,
      expected_version: 0,
      expected_assignment_version: 0,
      expected_generation: 7,
      [field]: 42,
    },
  });
  const before = await f.state.snapshot(s.tenantId);
  await f.error(await f.post(s, source, body), 409, code);
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('rejects another payload on the same committed key and never creates another contact', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    body = f.payload(source, null);
  await f.bound(await f.post(s, source, body));
  const before = await f.state.snapshot(s.tenantId);
  await f.error(
    await f.post(s, source, {
      ...body,
      target: { kind: 'new', display_name: 'Different payload', phones: [] },
    }),
    409,
    'IDEMPOTENCY_CONFLICT',
  );
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('denies foreign target and missing account/conversation associations without side effects', async () => {
  const a = await f.seed(),
    b = await f.seed(),
    source = await f.seedState.subject(a),
    target = await f.seedState.subject(b, { kind: 'contact' });
  const before = await f.state.snapshot(a.tenantId);
  await f.error(await f.post(a, source, f.payload(source, target)), 404, 'RESOURCE_UNAVAILABLE');
  await f.error(
    await f.post(a, source, f.payload(source, null, { account_id: b.accountIds[0] })),
    409,
    'VERSION_CONFLICT',
  );
  expect(await f.state.snapshot(a.tenantId)).toEqual(before);
});
it('returns a closed safe conflict for already-bound own target', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s, { kind: 'contact' }),
    before = await f.state.snapshot(s.tenantId);
  await f.error(await f.post(s, source, f.payload(source, source)), 409, 'ALREADY_BOUND');
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('denies disabled membership before either discovery or effect', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  await f.access.database.admin.query(
    'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.actorId],
  );
  const before = await f.state.snapshot(s.tenantId);
  await f.error(await f.post(s, source, f.payload(source, null)), 401, 'SESSION_UNAVAILABLE');
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});

async function expectBindingAudit(
  s: PolicyScenario,
  source: BindingSubject,
  action: 'conversation.bind' | 'conversation.rebind',
): Promise<void> {
  const events = (await f.state.rows(s.tenantId, 'audit.events')).filter(
    (row) => row['action'] === action,
  );
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({
    tenant_id: s.tenantId,
    actor_id: s.actorId,
    entity_id: source.conversationId,
    action,
    level: 'info',
    outcome: 'completed',
    reason: 'none',
  });
  const intents = await f.state.rows(s.tenantId, 'messaging.change_intents');
  expect(events[0]?.['correlation_id']).toBe(
    intents.find((row) => row['subject_id'] === source.id)?.['id'],
  );
  expect(typeof events[0]?.['id']).toBe('string');
}

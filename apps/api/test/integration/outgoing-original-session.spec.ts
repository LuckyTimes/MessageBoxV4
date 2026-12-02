import { expect, it } from 'vitest';
import { Client } from 'pg';
import { z } from 'zod';
import {
  originSuite,
  originRow,
  recover,
  captured,
  anotherLogin,
} from '../fixtures/outgoing-origin-fixture.js';

const current = originSuite();
it('CAPTURE-001 real production HTTP captures exact original auth bytes in same committed intent graph', async () => {
  const c = current();
  const result = await c.accepted(await c.send());
  const row = await originRow(c);
  const reference = z
    .object({
      tenantId: z.uuid(),
      userId: z.uuid(),
      sessionId: z.uuid(),
      purpose: z.literal('original_local_session'),
    })
    .parse(JSON.parse(z.string().parse(row.original_session_reference)));
  expect(reference).toMatchObject({
    tenantId: c.actor.tenantId,
    userId: c.actor.actorId,
    sessionId: c.actor.sessionId,
  });
  expect(reference.sessionId).not.toBe(c.request.session_id);
  expect(row).toMatchObject({
    session_id: c.request.session_id,
    original_command_key: c.request.idempotency_key,
    intent_id: result.intent_id,
    message_id: result.message_id,
    current_attempt_id: result.initial_attempt_id,
  });
  const observations = await captured(c);
  const origin = observations.find((x) => x.operationId === 'outgoing:' + result.intent_id);
  expect(origin).toMatchObject({
    bytes: row.original_session_reference,
    tenantId: c.actor.tenantId,
    actorId: c.actor.actorId,
  });
  expect(c.f.client.events).toContainEqual(
    expect.objectContaining({ type: 'commit', operationId: origin?.operationId, pid: origin?.pid }),
  );
  expect(await recover(c, JSON.parse(z.string().parse(row.original_session_reference)))).toEqual({
    allowed: true,
    tenantId: c.actor.tenantId,
    actorId: c.actor.actorId,
  });
  const stored = await c.stored();
  expect(stored).toMatchObject({
    intentId: row.intent_id,
    messageId: row.message_id,
    sessionId: c.request.session_id,
    generation: c.request.dialog_generation,
    actorId: c.actor.actorId,
  });
  await c.added();
});
it('CAPTURE-002 later login replays original immutable provenance and key after original logout', async () => {
  const c = current();
  const primary = c.actor;
  c.actor = await anotherLogin(c);
  const result = await c.accepted(await c.send()),
    row = await originRow(c);
  const second = primary;
  expect(second.sessionId).not.toBe(c.actor.sessionId);
  expect((await c.f.client.post(c.actor, 'auth/logout', {})).status).toBe(200);
  const reference: unknown = JSON.parse(z.string().parse(row.original_session_reference));
  expect(await recover(c, reference)).toEqual({ allowed: false });
  expect(await c.accepted(await c.f.send(second, c.request))).toEqual(result);
  expect(await originRow(c)).toEqual(row);
  const other = { ...c.request, idempotency_key: crypto.randomUUID() };
  const fresh = await c.f.accept(second, other);
  const freshRow: unknown = (
    await c.f.state.admin.query(
      'SELECT original_session_reference FROM messaging.outgoing_outbox WHERE message_id=$1',
      [fresh.message_id],
    )
  ).rows[0];
  expect(
    z
      .object({ sessionId: z.uuid() })
      .parse(
        JSON.parse(
          z.object({ original_session_reference: z.string() }).parse(freshRow)
            .original_session_reference,
        ),
      ).sessionId,
  ).toBe(second.sessionId);
  c.actor = second;
});
it.each(['integrity', 'tenant', 'session', 'missing', 'browser'] as const)(
  'CAPTURE-003 %s provenance cannot authenticate a recovered job',
  async (mode) => {
    const c = current();
    await c.accepted(await c.send());
    const bytes = z.string().parse((await originRow(c)).original_session_reference);
    const reference = z.record(z.string(), z.unknown()).parse(JSON.parse(bytes));
    const value =
      mode === 'missing'
        ? null
        : mode === 'browser'
          ? { tenantId: c.actor.tenantId, actorId: c.actor.actorId }
          : {
              ...reference,
              ...(mode === 'integrity' ? { integrity: '0'.repeat(64) } : {}),
              ...(mode === 'tenant' ? { tenantId: c.f.principals.foreign.tenantId } : {}),
              ...(mode === 'session' ? { sessionId: c.f.principals.operator.sessionId } : {}),
            };
    expect(await recover(c, value)).toEqual({ allowed: false });
  },
);
it('CAPTURE-004 correct reference rejects a different tenant T10 scope', async () => {
  const c = current();
  await c.accepted(await c.send());
  expect(
    await recover(
      c,
      JSON.parse(z.string().parse((await originRow(c)).original_session_reference)),
      c.f.principals.foreign.tenantId,
    ),
  ).toEqual({ allowed: false });
});
it('CAPTURE-005 runtime cannot rewrite origin bytes or original command pairing', async () => {
  const c = current();
  await c.accepted(await c.send());
  const row = await originRow(c);
  const client = new Client({ connectionString: c.f.access.database.runtimeUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [c.actor.tenantId]);
    await expect(
      client.query(
        'UPDATE messaging.outgoing_outbox SET original_session_reference=$1 WHERE id=$2',
        [row.original_session_reference, row.id],
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await client.query('ROLLBACK');
    await client.query('BEGIN');
    await client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [c.actor.tenantId]);
    await expect(
      client.query('UPDATE messaging.outgoing_outbox SET original_command_key=$1 WHERE id=$2', [
        crypto.randomUUID(),
        row.id,
      ]),
    ).rejects.toMatchObject({ code: '42501' });
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
  expect(await originRow(c)).toEqual(row);
});
it('CAPTURE-006 legacy row stays absent on replay and cannot recover a session', async () => {
  const c = current();
  const result = await c.accepted(await c.send());
  const row = await originRow(c);
  await c.f.state.admin.query(
    'UPDATE messaging.outgoing_outbox SET original_session_reference=NULL,original_command_key=NULL WHERE id=$1',
    [row.id],
  );
  expect(await c.accepted(await c.send())).toEqual(result);
  expect((await originRow(c)).original_session_reference).toBeNull();
  expect(await recover(c, null)).toEqual({ allowed: false });
});
it('CAPTURE-007 schema rejects cross-tenant origin and partial provenance', async () => {
  const c = current();
  await c.accepted(await c.send());
  const row = await originRow(c);
  const origin = z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(z.string().parse(row.original_session_reference)));
  await expect(
    c.f.state.admin.query(
      'UPDATE messaging.outgoing_outbox SET original_session_reference=$1 WHERE id=$2',
      [JSON.stringify({ ...origin, tenantId: c.f.principals.foreign.tenantId }), row.id],
    ),
  ).rejects.toMatchObject({ code: '23514' });
  await expect(
    c.f.state.admin.query(
      'UPDATE messaging.outgoing_outbox SET original_session_reference=NULL WHERE id=$1',
      [row.id],
    ),
  ).rejects.toMatchObject({ code: '23514' });
  expect(await originRow(c)).toEqual(row);
});
it('CAPTURE-008 browser cannot supply a provenance reference', async () => {
  const c = current();
  await c.denied(
    await c.send({ ...c.request, original_session_reference: { sessionId: c.actor.sessionId } }),
    400,
  );
  await c.unchanged();
});

it('CAPTURE-009 concurrent distinct logins commit exactly one original provenance and graph', async () => {
  const c = current(),
    second = await anotherLogin(c);
  const responses = await Promise.all([c.send(), c.f.send(second, c.request)]);
  const first = responses[0],
    last = responses[1];
  const a = await c.accepted(first),
    b = await c.accepted(last);
  expect(a).toEqual(b);
  await c.added();
  const row = await originRow(c),
    reference = z
      .object({ sessionId: z.uuid() })
      .parse(JSON.parse(z.string().parse(row.original_session_reference)));
  expect([c.actor.sessionId, second.sessionId]).toContain(reference.sessionId);
  const observations = await captured(c);
  expect(observations.find((x) => x.operationId === 'outgoing:' + row.intent_id)?.bytes).toBe(
    row.original_session_reference,
  );
  expect(await originRow(c)).toEqual(row);
});

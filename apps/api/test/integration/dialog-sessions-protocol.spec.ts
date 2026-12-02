import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openSessionHttpFixture, type SessionHttpFixture } from '../fixtures/session-http.js';
import { sessionCommand, sessionError } from '../fixtures/session-race-support.js';
import { sessionBodyGet } from '../fixtures/session-http-payload.js';
let f: SessionHttpFixture;
beforeAll(async () => {
  f = await openSessionHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('rejects GET payload, invalid UUID and POST query selectors and publishes explicit no-store responses', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    before = await f.state.snapshot(s);
  expect((await sessionBodyGet(f.http.sessionEndpoint(subject.id), s.cookie)).status).toBe(400);
  expect((await f.http.session(s, 'not-a-uuid')).status).toBe(400);
  const query = await f.http.request(s, {
    method: 'POST',
    path: 'subjects/' + subject.id + '/session-commands?claim=true',
    body: sessionCommand(),
  });
  expect(query.status).toBe(400);
  expect(await f.state.snapshot(s)).toEqual(before);
  const read = await f.http.session(s, subject.id);
  expect(read.status).toBe(200);
  expect(read.headers.get('cache-control')).toBe('no-store');
  const response = await f.command(s, subject, sessionCommand());
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
});
it('requires canonical versions and generation and rejects client authority claims rather than trusting them', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    before = await f.state.snapshot(s),
    full = sessionCommand();
  const { expected_version: expectedVersion, ...missingVersion } = full;
  const { dialog_generation: dialogGeneration, ...missingGeneration } = full;
  expect(expectedVersion).toBe(0);
  expect(dialogGeneration).toBe(7);
  for (const body of [
    missingVersion,
    missingGeneration,
    { ...full, tenant_id: s.tenantId, role: 'tenant_admin' },
    { ...full, expected_version: '0' },
  ])
    expect((await f.command(s, subject, body)).status).toBe(400);
  expect(await f.state.snapshot(s)).toEqual(before);
});
it('captures original raw mutation headers and command fields before the first await on the actual public facade', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    clientKey = randomUUID();
  expect(await f.http.sessionImmutable(s, subject.id, clientKey)).toMatchObject({
    type: 'immutable',
    status: 'found',
    count: 1,
  });
  expect((await f.current(s, subject.id)).responsibility).toMatchObject({
    owner_user_id: s.actorId,
  });
  const result = await f.access.database.admin.query<{
    client_key: string;
    subject_id: string;
    operation: string;
  }>('SELECT client_key,subject_id,operation FROM messaging.dialog_commands WHERE tenant_id=$1', [
    s.tenantId,
  ]);
  expect(result.rows).toEqual([
    { client_key: clientKey, subject_id: subject.id, operation: 'session:' + subject.id },
  ]);
});
it('takes over using current ACL without disclosing or rewriting the old hidden session group, author or history', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    hidden = s.groupIds[1];
  if (!hidden) throw new Error('Missing historical hidden group');
  const old = await f.state.responsibility(s, subject, { owner: s.targetId, group: hidden });
  await f.state.message(s, subject, { sessionId: old, historyGroupId: hidden });
  await f.access.database.admin.query(
    "UPDATE access.user_send_policies SET mode='selected' WHERE tenant_id=$1 AND user_id=$2",
    [s.tenantId, s.actorId],
  );
  expect((await f.current(s, subject.id)).responsibility).toBeNull();
  const before = await f.state.snapshot(s);
  const result = await f.successful(
    await f.command(s, subject, sessionCommand({ action: 'takeover' })),
  );
  expect(result.current.responsibility).toMatchObject({
    owner_user_id: s.actorId,
    group_id: subject.groupId,
  });
  const after = await f.state.snapshot(s),
    rows = z.array(z.record(z.string(), z.unknown()));
  const prior = rows.parse(before['responsibilities']).find((row) => row['id'] === old);
  const closed = rows.parse(after['responsibilities']).find((row) => row['id'] === old);
  if (!prior || !closed) throw new Error('Missing actual historical responsibility');
  expect(typeof closed['ended_at']).toBe('string');
  expect(closed['ended_by_user_id']).toBe(s.actorId);
  expect(closed['close_reason']).toBe('takeover');
  expect(typeof closed['updated_at']).toBe('string');
  expect({
    ...closed,
    ended_at: prior['ended_at'],
    ended_by_user_id: prior['ended_by_user_id'],
    close_reason: prior['close_reason'],
    updated_at: prior['updated_at'],
  }).toEqual(prior);
  expect(after['messages']).toEqual(before['messages']);
});
it('validates stale expectations before own-active noop and does not persist a new outcome for that rejected key', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.successful(await f.command(s, subject, sessionCommand()));
  const before = await f.state.snapshot(s);
  await sessionError(await f.command(s, subject, sessionCommand()), 409, 'VERSION_CONFLICT');
  expect(await f.state.snapshot(s)).toEqual(before);
});

it('does not expose or claim an unassigned subject when its actual account/user group intersection is empty', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s, true),
    account = s.accountIds[1];
  if (!account) throw new Error('Missing actual disallowed account');
  await f.access.database.admin.query(
    'UPDATE messaging.conversations SET account_id=$3 WHERE tenant_id=$1 AND id=$2',
    [s.tenantId, subject.conversationId, account],
  );
  const before = await f.state.snapshot(s);
  await sessionError(await f.http.session(s, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  await sessionError(
    await f.command(s, subject, sessionCommand({ group_id: subject.groupId })),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  expect(await f.state.snapshot(s)).toEqual(before);
});

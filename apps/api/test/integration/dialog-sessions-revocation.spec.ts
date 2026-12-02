import { afterAll, beforeAll, expect, it } from 'vitest';
import { openSessionHttpFixture, type SessionHttpFixture } from '../fixtures/session-http.js';
import {
  sessionCommand,
  sessionError,
  heldBackend,
  witnessBlocked,
  releaseAll,
  revokeGroups,
} from '../fixtures/session-race-support.js';
let f: SessionHttpFixture;
beforeAll(async () => {
  f = await openSessionHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('lets an already locked claim commit before real group revoke, then denies original-key replay', async () => {
  const s = await f.seed(),
    admin = await f.other(s),
    subject = await f.state.subject(s),
    body = sessionCommand();
  const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.arm(s, subject.id, 'session-command-pause');
  const claim = f.command(s, subject, body),
    pending: Promise<unknown>[] = [claim];
  try {
    const holder = await heldBackend(f, count),
      revoke = revokeGroups(f, admin);
    pending.push(revoke);
    await witnessBlocked(f, holder);
    await f.http.release();
    expect((await f.successful(await claim)).current.subject_version).toBe(1);
    expect((await revoke).status).toBe(200);
    const before = await f.state.snapshot(s);
    await sessionError(await f.command(s, subject, body), 404, 'RESOURCE_UNAVAILABLE');
    expect(await f.state.snapshot(s)).toEqual(before);
  } finally {
    await releaseAll(f, pending);
  }
});
it('lets an already staged real revoke commit before claim and prevents any responsibility or ledger write', async () => {
  const s = await f.seed(),
    admin = await f.other(s),
    subject = await f.state.subject(s),
    before = await f.state.snapshot(s);
  const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.arm(admin, subject.id, 'session-revoke-pause');
  const revoke = revokeGroups(f, admin),
    pending: Promise<unknown>[] = [revoke];
  try {
    const holder = await heldBackend(f, count),
      claim = f.command(s, subject, sessionCommand());
    pending.push(claim);
    await witnessBlocked(f, holder);
    await f.http.release();
    expect((await revoke).status).toBe(200);
    await sessionError(await claim, 404, 'RESOURCE_UNAVAILABLE');
    expect(await f.state.snapshot(s)).toEqual(before);
  } finally {
    await releaseAll(f, pending);
  }
});
it('publishes the held authorized read before revoke and never returns its old owner on a later read', async () => {
  const s = await f.seed(),
    admin = await f.other(s),
    subject = await f.state.subject(s);
  await f.successful(await f.command(s, subject, sessionCommand()));
  const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.arm(s, subject.id, 'session-read-pause');
  const read = f.current(s, subject.id),
    pending: Promise<unknown>[] = [read];
  try {
    const holder = await heldBackend(f, count),
      revoke = revokeGroups(f, admin);
    pending.push(revoke);
    await witnessBlocked(f, holder);
    await f.http.release();
    expect((await read).responsibility).toMatchObject({ owner_user_id: s.actorId });
    expect((await revoke).status).toBe(200);
    await sessionError(await f.http.session(s, subject.id), 404, 'RESOURCE_UNAVAILABLE');
  } finally {
    await releaseAll(f, pending);
  }
});
it('scopes the same client key independently to two actors and two tenants', async () => {
  const a = await f.seed(),
    admin = await f.other(a),
    b = await f.seed();
  const own = await f.state.subject(a),
    foreign = await f.state.subject(b),
    body = sessionCommand();
  await f.successful(await f.command(a, own, body));
  await f.successful(await f.command(b, foreign, body));
  const result = await f.successful(
    await f.command(admin, own, { ...body, action: 'takeover', expected_version: 1 }),
  );
  expect(result.current.responsibility).toMatchObject({ owner_user_id: admin.actorId });
  expect((await f.state.snapshot(a))['dialog_commands']).toHaveLength(2);
  expect((await f.state.snapshot(b))['dialog_commands']).toHaveLength(1);
});

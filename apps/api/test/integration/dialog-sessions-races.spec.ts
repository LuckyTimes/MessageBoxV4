import { afterAll, beforeAll, expect, it } from 'vitest';
import { openSessionHttpFixture, type SessionHttpFixture } from '../fixtures/session-http.js';
import {
  sessionCommand,
  sessionError,
  heldBackend,
  witnessBlocked,
  releaseAll,
} from '../fixtures/session-race-support.js';
let f: SessionHttpFixture;
beforeAll(async () => {
  f = await openSessionHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('serializes concurrent identical own keys and publishes only one durable result', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    body = sessionCommand();
  const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.arm(s, subject.id, 'session-command-pause');
  const first = f.command(s, subject, body),
    pending: Promise<unknown>[] = [first];
  try {
    const holder = await heldBackend(f, count),
      second = f.command(s, subject, body);
    pending.push(second);
    await witnessBlocked(f, holder);
    await f.http.release();
    const a = await f.successful(await first),
      b = await f.successful(await second);
    expect(b).toEqual(a);
    const state = await f.state.snapshot(s);
    expect(state['responsibilities']).toHaveLength(1);
    expect(state['dialog_commands']).toHaveLength(1);
    expect(state['change_intents']).toHaveLength(1);
  } finally {
    await releaseAll(f, pending);
  }
});
it('gives one actual winner to two different actors claiming the same original version', async () => {
  const s = await f.seed(),
    other = await f.other(s),
    subject = await f.state.subject(s);
  const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.arm(s, subject.id, 'session-command-pause');
  const first = f.command(s, subject, sessionCommand()),
    pending: Promise<unknown>[] = [first];
  try {
    const holder = await heldBackend(f, count),
      second = f.command(other, subject, sessionCommand());
    pending.push(second);
    await witnessBlocked(f, holder);
    await f.http.release();
    expect((await f.successful(await first)).current.responsibility).toMatchObject({
      owner_user_id: s.actorId,
    });
    await sessionError(await second, 409, 'VERSION_CONFLICT');
    expect((await f.state.snapshot(s))['responsibilities']).toHaveLength(1);
  } finally {
    await releaseAll(f, pending);
  }
});
it.each(['takeover-first', 'close-first'] as const)(
  'serializes real takeover/close with %s and retains exactly one transition',
  async (order) => {
    const s = await f.seed(),
      other = await f.other(s),
      subject = await f.state.subject(s);
    await f.successful(await f.command(s, subject, sessionCommand()));
    const firstActor = order === 'takeover-first' ? other : s,
      secondActor = order === 'takeover-first' ? s : other;
    const firstAction = order === 'takeover-first' ? 'takeover' : 'close',
      secondAction = order === 'takeover-first' ? 'close' : 'takeover';
    const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
    await f.arm(firstActor, subject.id, 'session-command-pause');
    const first = f.command(
        firstActor,
        subject,
        sessionCommand({ action: firstAction, expected_version: 1 }),
      ),
      pending: Promise<unknown>[] = [first];
    try {
      const holder = await heldBackend(f, count);
      const second = f.command(
        secondActor,
        subject,
        sessionCommand({ action: secondAction, expected_version: 1 }),
      );
      pending.push(second);
      await witnessBlocked(f, holder);
      await f.http.release();
      const result = await f.successful(await first);
      await sessionError(
        await second,
        409,
        order === 'takeover-first' ? 'OWNERSHIP_CHANGED' : 'VERSION_CONFLICT',
      );
      expect(result.current.subject_version).toBe(2);
      expect((await f.state.snapshot(s))['change_intents']).toHaveLength(2);
      expect((await f.current(other, subject.id)).responsibility).toEqual(
        result.current.responsibility,
      );
    } finally {
      await releaseAll(f, pending);
    }
  },
);
it('keeps a real shared read coherent while claim waits, and permits an unrelated tenant to read', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    b = await f.seed(),
    foreign = await f.state.subject(b);
  const count = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.arm(s, subject.id, 'session-read-pause');
  const first = f.current(s, subject.id),
    pending: Promise<unknown>[] = [first];
  try {
    const holder = await heldBackend(f, count),
      claim = f.command(s, subject, sessionCommand());
    pending.push(claim);
    await witnessBlocked(f, holder);
    expect((await f.current(b, foreign.id)).responsibility).toEqual({ state: 'none' });
    await f.http.release();
    expect((await first).responsibility).toEqual({ state: 'none' });
    expect((await f.successful(await claim)).current.responsibility).toMatchObject({
      owner_user_id: s.actorId,
    });
    expect((await f.current(s, subject.id)).responsibility).toMatchObject({
      owner_user_id: s.actorId,
    });
  } finally {
    await releaseAll(f, pending);
  }
});

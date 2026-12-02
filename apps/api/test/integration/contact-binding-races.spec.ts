import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
import type { BindingSubject } from '../fixtures/binding-seed.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import {
  pair,
  pairedCommand,
  heldBinding,
  witnessBindingDenied,
  releaseBinding,
  raceError,
  revokeBindingGroups,
} from '../fixtures/binding-race-support.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it.each(['unbound-different-targets', 'contact-rebind', 'reverse-contacts'] as const)(
  'serializes intersecting binding plans %s with one complete effect',
  async (mode) => {
    const s = await f.seed();
    const source = await f.seedState.subject(s, {
      kind: mode === 'unbound-different-targets' ? 'conversation' : 'contact',
    });
    const target = await f.seedState.subject(s, { kind: 'contact' });
    const other = await f.seedState.subject(s, { kind: 'contact' });
    const loserSource = mode === 'reverse-contacts' ? target : source;
    const loserTarget = mode === 'reverse-contacts' ? source : other;
    await f.seedState.message(s, source, { attachment: true });
    const [winner, loser] = await pair(f, {
      actor: s,
      source,
      first: () => f.post(s, source, f.payload(source, target)),
      second: () => f.post(s, loserSource, f.payload(loserSource, loserTarget)),
    });
    await f.bound(winner);
    await raceError(loser, 'VERSION_CONFLICT');
    expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
    expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(2);
    expect(await f.state.subject(s.tenantId, source.id)).toMatchObject({ version: 1 });
    expect(await f.state.subject(s.tenantId, target.id)).toMatchObject({ version: 1 });
    expect(await f.state.subject(s.tenantId, other.id)).toMatchObject({ version: 0 });
  },
);
it.each([false])('serializes bind with actual 036 transfer, bind first=%s', async (first) => {
  await pairedCommand(f, 'transfer', first);
});
it.each([false])('serializes bind with actual 035 close, bind first=%s', async (first) => {
  await pairedCommand(f, 'close', first);
});
async function revokedResult(
  input: Readonly<{
    s: PolicyScenario;
    source: BindingSubject;
    payload: Readonly<Record<string, unknown>>;
    bindFirst: boolean;
    responses: readonly [Response, Response];
  }>,
) {
  const { s, source, payload, bindFirst } = input;
  const [first, second] = input.responses;
  if (bindFirst) {
    expect(await f.bound(first)).toMatchObject({ status: 'bound' });
    expect(second.status).toBe(200);
    const committed = await f.state.snapshot(s.tenantId);
    await f.error(await f.post(s, source, payload), 404, 'RESOURCE_UNAVAILABLE');
    expect(await f.state.snapshot(s.tenantId)).toEqual(committed);
  } else {
    expect(first.status).toBe(200);
    await raceError(second, 'RESOURCE_UNAVAILABLE');
  }
}
it.each([true, false])(
  'serializes bind with genuine Access revoke, bind first=%s',
  async (bindFirst) => {
    const s = await f.seed({ actorRole: 'manager' }),
      admin = await f.other(s);
    const source = await f.seedState.subject(s),
      target = await f.seedState.subject(s, { kind: 'contact' });
    const next = f.http.events.filter((e) => e.type === 'paused').length + 1;
    await f.http.arm(
      { ...(bindFirst ? s : admin), targetId: source.id },
      bindFirst ? 'session-command-pause' : 'session-revoke-pause',
    );
    const payload = f.payload(source, target);
    const bind = () => f.post(s, source, payload);
    const revoke = () => revokeBindingGroups(f, admin);
    const first = bindFirst ? bind() : revoke(),
      pending: Promise<unknown>[] = [first];
    try {
      const holder = await heldBinding(f, next);
      const cursor = f.http.events.length;
      const second = bindFirst ? revoke() : bind();
      pending.push(second);
      await witnessBindingDenied(f, holder, cursor);
      await f.http.release();
      await revokedResult({
        s,
        source,
        payload,
        bindFirst,
        responses: [await first, await second],
      });
      expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(
        bindFirst ? 1 : 0,
      );
      expect(await f.state.subject(s.tenantId, source.id)).toMatchObject({
        version: bindFirst ? 1 : 0,
      });
    } finally {
      await releaseBinding(f, pending);
    }
  },
);

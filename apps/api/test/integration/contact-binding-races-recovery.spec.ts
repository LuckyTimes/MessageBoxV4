import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
import {
  heldBinding,
  witnessBindingDenied,
  releaseBinding,
  pairedCommand,
} from '../fixtures/binding-race-support.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('replans a real stale new target after two committed discoveries with fresh proofs', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  const payload = f.payload(source, null);
  const next = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.http.arm({ ...s, targetId: source.id }, 'session-binding-replan');
  const first = f.post(s, source, payload),
    second = f.post(s, source, payload);
  try {
    await f.http.marker('paused', next + 1);
    const plans = f.http.events.filter(
      (e) => e.stage === 'actual-037-readonly-discovery-committed',
    );
    expect(plans).toHaveLength(2);
    expect(plans[0]?.messageId).not.toBe(plans[1]?.messageId);
    const cursor = f.http.events.length;
    await f.http.release();
    const holder = await heldBinding(f, next + 2);
    await witnessBindingDenied(f, holder, cursor);
    await f.http.release();
    const a = await f.bound(await first),
      b = await f.bound(await second);
    expect(a).toEqual(b);
    expect(f.http.events).toContainEqual(
      expect.objectContaining({
        stage: 'actual-037-binding-plan-changed',
      }),
    );
    expect(
      f.http.events.filter((e) => e.stage === 'actual-037-readonly-discovery-committed'),
    ).toHaveLength(3);
    expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(1);
    expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
    expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(2);
  } finally {
    await releaseBinding(f, [first, second]);
  }
});
it('serializes bind with actual 036 transfer, bind first=true', async () => {
  await pairedCommand(f, 'transfer', true);
});
it('serializes bind with actual 035 close, bind first=true', async () => {
  await pairedCommand(f, 'close', true);
});

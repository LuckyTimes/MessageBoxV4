import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  mutationBarrier,
  openLocalMutationFixture,
  type LocalMutationFixture,
} from '../fixtures/local-mutation-session.js';

let fixture: LocalMutationFixture;
beforeAll(async () => {
  fixture = await openLocalMutationFixture();
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await fixture.close();
});

it('M01 commits an ordinary mutation with its original session and scoped CSRF intact', async () => {
  const s = await fixture.scenario();
  const before = await fixture.session(s);
  const intent = await fixture.prepare(s);
  const event = randomUUID();
  try {
    expect(Object.keys(intent)).toEqual([]);
    expect(fixture.facade.resolve(intent)).toEqual({ tenantId: s.tenantId, actorId: s.actorId });
    await fixture.run(s, intent, async (scope) => {
      await fixture.write(scope, s, event);
      await fixture.facade.revalidate(scope, intent);
    });
    expect(await fixture.count(event)).toBe(1);
    expect(await fixture.session(s)).toEqual(before);
  } finally {
    fixture.facade.finish(intent);
  }
});

it('M02 rolls back when CSRF changes during runner final admission after the consumer check', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.prepare(s);
  const event = randomUUID();
  const trace: string[] = [];
  expect(await fixture.csrfWriteAllowed()).toBe(false);
  try {
    await expect(
      fixture.run(s, intent, async (scope) => {
        await fixture.write(scope, s, event);
        trace.push('business_staged');
        await fixture.facade.revalidate(scope, intent);
        trace.push('consumer_checked');
        fixture.replaceAfterNextSessionRead(s, trace);
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  } finally {
    vi.restoreAllMocks();
    await fixture.restoreCsrf(s);
    fixture.facade.finish(intent);
  }
  trace.push('rollback_observed');
  expect(await fixture.count(event)).toBe(0);
  expect(trace).toEqual([
    'business_staged',
    'consumer_checked',
    'runner_final_session_read',
    'controlled_admin_csrf_replaced',
    'rollback_observed',
  ]);
  const retry = await fixture.prepare(s);
  try {
    await fixture.run(s, retry, async (scope) => {
      await fixture.write(scope, s, event);
      await fixture.facade.revalidate(scope, retry);
    });
    expect(await fixture.count(event)).toBe(1);
  } finally {
    fixture.facade.finish(retry);
  }
});

it('M03 denies a prepared mutation after another actual administrator revokes its sessions', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.prepare(s);
  const event = randomUUID();
  let entered = false;
  try {
    await fixture.revoke(s);
    await expect(
      fixture.run(s, intent, async (scope) => {
        entered = true;
        await fixture.write(scope, s, event);
      }),
    ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
    expect(entered).toBe(false);
    expect(await fixture.count(event)).toBe(0);
  } finally {
    fixture.facade.finish(intent);
  }
});

it('M04 rolls back when the unchanged original expiry crosses the actual database clock', async () => {
  const s = await fixture.scenario();
  const expiry = await fixture.shortExpiry(s);
  const intent = await fixture.prepare(s);
  const event = randomUUID();
  try {
    await expect(
      fixture.run(s, intent, async (scope) => {
        await fixture.write(scope, s, event);
        await fixture.base.waitForExpiry(s, expiry);
      }),
    ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
    expect(await fixture.count(event)).toBe(0);
  } finally {
    fixture.facade.finish(intent);
  }
});

it('M05 rejects copied, serialized, ordinary, foreign-instance and wrong-tenant evidence', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.prepare(s);
  const serialized: unknown = JSON.parse(JSON.stringify(intent));
  const ordinary = await fixture.base.core.authentication.verifyCookie(s.cookie);
  const foreign = await fixture.foreign(s);
  const other = await fixture.scenario();
  try {
    expect(() => fixture.facade.proof({ ...intent })).toThrow();
    expect(() => fixture.facade.proof(serialized)).toThrow();
    expect(() => fixture.facade.proof(ordinary)).toThrow();
    expect(foreign.facade.resolve(foreign.intent).actorId).toBe(s.actorId);
    expect(() => fixture.facade.proof(foreign.intent)).toThrow();
    await fixture.base.run(other, 'shared', async (scope) => {
      await expect(fixture.facade.revalidate(scope, intent)).rejects.toThrow();
    });
    await expect(
      fixture.base.core.runner.run(
        {
          admission: fixture.facade.proof(intent),
          operationId: randomUUID(),
          locks: [],
        },
        (scope) => fixture.write(scope, s, randomUUID()),
      ),
    ).rejects.toThrow();
  } finally {
    fixture.facade.finish(intent);
    foreign.facade.finish(foreign.intent);
  }
});

it('M06 rejects its exact proof after scope closure even before explicit finish', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.prepare(s);
  const event = randomUUID();
  const closed = await fixture.run(s, intent, async (scope) => {
    await fixture.write(scope, s, event);
    await fixture.facade.revalidate(scope, intent);
    return scope;
  });
  expect(await fixture.count(event)).toBe(1);
  expect(() => fixture.facade.resolve(intent)).toThrow();
  expect(() => fixture.facade.proof(intent)).toThrow();
  await expect(fixture.base.core.authentication.revalidate(closed, intent)).rejects.toThrow();
  await expect(
    fixture.run(s, intent, (scope) => fixture.write(scope, s, randomUUID())),
  ).rejects.toThrow();
  fixture.facade.finish(intent);
  fixture.facade.finish(intent);
  expect(() => fixture.facade.proof(intent)).toThrow();
});

it('M07 denies reuse in a second genuinely active transaction while the first scope is live', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.prepare(s);
  const firstEvent = randomUUID(),
    secondEvent = randomUUID();
  const entered = mutationBarrier(),
    release = mutationBarrier();
  const first = fixture.run(s, intent, async (scope) => {
    await fixture.write(scope, s, firstEvent);
    entered.release();
    await release.ready;
    await fixture.facade.revalidate(scope, intent);
  });
  try {
    await Promise.race([entered.ready, first]);
    await expect(
      fixture.run(s, intent, (scope) => fixture.write(scope, s, secondEvent)),
    ).rejects.toThrow();
  } finally {
    release.release();
    await first;
    fixture.facade.finish(intent);
  }
  expect(await fixture.count(firstEvent)).toBe(1);
  expect(await fixture.count(secondEvent)).toBe(0);
});

it('M08 rejects late revalidation completion after the owning intent was finished', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.prepare(s);
  const event = randomUUID();
  const read = fixture.base.core.reader.findCurrent.bind(fixture.base.core.reader);
  const entered = mutationBarrier(),
    release = mutationBarrier();
  const trace: string[] = [];
  let originalReadCompleted = false;
  try {
    await expect(
      fixture.run(s, intent, async (scope) => {
        await fixture.write(scope, s, event);
        trace.push('business_staged');
        vi.spyOn(fixture.base.core.reader, 'findCurrent').mockImplementationOnce(
          async (...args) => {
            const current = await read(...args);
            originalReadCompleted = true;
            trace.push('original_query_completed');
            entered.release();
            await release.ready;
            trace.push('original_read_released');
            return current;
          },
        );
        const checking = fixture.facade.revalidate(scope, intent);
        await Promise.race([entered.ready, checking]);
        fixture.facade.finish(intent);
        trace.push('intent_finished_while_await_pending');
        release.release();
        await checking;
      }),
    ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
    expect(originalReadCompleted).toBe(true);
    expect(trace).toEqual([
      'business_staged',
      'original_query_completed',
      'intent_finished_while_await_pending',
      'original_read_released',
    ]);
    expect(await fixture.count(event)).toBe(0);
    expect(() => fixture.facade.proof(intent)).toThrow();
  } finally {
    release.release();
    fixture.facade.finish(intent);
  }
});

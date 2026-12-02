import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  openMembershipTerminalFixture,
  terminalHeaders,
  type MembershipTerminalFixture,
} from '../fixtures/local-membership-terminal-session.js';
let fixture: MembershipTerminalFixture;
beforeAll(async () => {
  fixture = await openMembershipTerminalFixture();
});
afterAll(async () => {
  await fixture.close();
});
function barrier() {
  let release = (): void => {
    throw new Error('Uninitialized');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
it('retires only its scoped proof and leaves the original ordinary proof unchanged', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.core.facade.prepare(terminalHeaders(s));
  await fixture.run(s, 'exclusive', async (scope, ordinary) => {
    await fixture.core.facade.revalidateBefore(scope, intent);
    const proof = fixture.core.facade.originalProof(scope, intent);
    expect(fixture.core.authentication.resolve(proof).actorId).toBe(s.actorId);
    expect(() => fixture.core.authentication.resolve({ ...proof })).toThrow();
    expect(() => fixture.core.facade.originalProof({ ...scope }, intent)).toThrow();
    fixture.core.facade.finish(intent);
    fixture.core.facade.finish(intent);
    expect(() => fixture.core.authentication.resolve(proof)).toThrow();
    await expect(fixture.core.authentication.revalidate(scope, proof)).rejects.toThrow();
    await fixture.core.authentication.revalidate(scope, ordinary);
  });
});
it('rejects shared authority scopes before exposing a terminal original proof', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.core.facade.prepare(terminalHeaders(s));
  await fixture.run(s, 'shared', async (scope) => {
    await expect(fixture.core.facade.revalidateBefore(scope, intent)).rejects.toThrow();
    expect(() => fixture.core.facade.originalProof(scope, intent)).toThrow();
  });
  fixture.core.facade.finish(intent);
});
it('rejects a copied intent and any capability retained after its exact scope closes', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.core.facade.prepare(terminalHeaders(s));
  let retained: object | undefined;
  await fixture.run(s, 'exclusive', async (scope) => {
    await fixture.core.facade.revalidateBefore(scope, intent);
    retained = fixture.core.facade.originalProof(scope, intent);
    expect(() => fixture.core.facade.resolve({ ...intent })).toThrow();
  });
  expect(() => fixture.core.authentication.resolve(retained)).toThrow();
  expect(() => fixture.core.facade.resolve(intent)).toThrow();
  fixture.core.facade.finish(intent);
});
it('does not recreate an intent finished during the first awaited session validation', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.core.facade.prepare(terminalHeaders(s));
  await fixture.run(s, 'exclusive', async (scope) => {
    const entered = barrier(),
      release = barrier();
    const read = fixture.core.reader.findCurrent.bind(fixture.core.reader);
    const spy = vi
      .spyOn(fixture.core.reader, 'findCurrent')
      .mockImplementationOnce(async (...args) => {
        const result = await read(...args);
        entered.release();
        await release.ready;
        return result;
      });
    const checking = fixture.core.facade.revalidateBefore(scope, intent);
    await entered.ready;
    fixture.core.facade.finish(intent);
    release.release();
    try {
      await expect(checking).rejects.toThrow();
    } finally {
      spy.mockRestore();
    }
    expect(() => fixture.core.facade.originalProof(scope, intent)).toThrow();
  });
});
it('retires a scoped proof that finishes creation after the owning intent was finished', async () => {
  const s = await fixture.scenario();
  const intent = await fixture.core.facade.prepare(terminalHeaders(s));
  await fixture.run(s, 'exclusive', async (scope) => {
    const entered = barrier(),
      release = barrier();
    let lateProof: object | undefined;
    const create = fixture.core.authentication.createTerminalProof.bind(
      fixture.core.authentication,
    );
    const spy = vi
      .spyOn(fixture.core.authentication, 'createTerminalProof')
      .mockImplementationOnce(async (...args) => {
        const proof = await create(...args);
        lateProof = proof;
        entered.release();
        await release.ready;
        return proof;
      });
    const checking = fixture.core.facade.revalidateBefore(scope, intent);
    await entered.ready;
    fixture.core.facade.finish(intent);
    release.release();
    try {
      await expect(checking).rejects.toThrow();
    } finally {
      spy.mockRestore();
    }
    expect(() => fixture.core.authentication.resolve(lateProof)).toThrow();
  });
});
it('rejects repeated concurrent apply without replacing the first exact receipt', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s);
  operation.workflow.action = async (scope) => {
    const result = await fixture.core.memberships.apply(scope, operation.workflow.input.input);
    operation.workflow.receipt = result.receipt;
    const first = fixture.core.facade.applyPoststate(scope, operation.intent, result.receipt);
    await expect(
      fixture.core.facade.applyPoststate(scope, operation.intent, result.receipt),
    ).rejects.toThrow();
    await first;
    operation.workflow.applied = true;
  };
  await operation.executor.execute(operation.intent);
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('rejects a forged receipt and rolls actual name mutation back', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s);
  operation.workflow.action = async (scope) => {
    const result = await fixture.core.memberships.apply(scope, operation.workflow.input.input);
    operation.workflow.receipt = result.receipt;
    await fixture.core.facade.applyPoststate(scope, operation.intent, { ...result.receipt });
  };
  await expect(operation.executor.execute(operation.intent)).rejects.toThrow();
  await fixture.run(s, 'shared', async (scope) => {
    expect((await fixture.core.identity.findMembership(scope, { userId: s.actorId }))?.name).toBe(
      'Local auth actor',
    );
  });
});
it('cannot resume an apply awaiting the real owner receipt after finish', async () => {
  const s = await fixture.scenario();
  const operation = await fixture.operation(s);
  const entered = barrier(),
    release = barrier();
  const check = fixture.core.memberships.requireTerminalContext.bind(fixture.core.memberships);
  const spy = vi
    .spyOn(fixture.core.memberships, 'requireTerminalContext')
    .mockImplementationOnce(async (...args) => {
      const result = await check(...args);
      entered.release();
      await release.ready;
      return result;
    });
  const executing = operation.executor.execute(operation.intent);
  await entered.ready;
  fixture.core.facade.finish(operation.intent);
  release.release();
  try {
    await expect(executing).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
});
it('rejects an already aborted preparation without publishing an intent', async () => {
  const s = await fixture.scenario();
  const signal = new AbortController();
  signal.abort();
  await expect(fixture.core.facade.prepare(terminalHeaders(s), signal.signal)).rejects.toThrow();
});

it('rejects expiry while the final actual receipt revalidation is awaiting completion', async () => {
  const s = await fixture.scenario();
  const seeded = await fixture.seed.database.admin.query<{ expiry: string }>(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '3 seconds' WHERE id=$1 RETURNING expires_at::text AS expiry",
    [s.sessionId],
  );
  const expiry = seeded.rows[0]?.expiry;
  if (!expiry) throw new Error('Missing captured expiry');
  const operation = await fixture.operation(s);
  const entered = barrier(),
    release = barrier();
  const check = fixture.core.memberships.requireTerminalContext.bind(fixture.core.memberships);
  let calls = 0;
  const spy = vi
    .spyOn(fixture.core.memberships, 'requireTerminalContext')
    .mockImplementation(async (...args) => {
      const context = await check(...args);
      calls += 1;
      if (calls === 4) {
        entered.release();
        await release.ready;
      }
      return context;
    });
  const executing = operation.executor.execute(operation.intent);
  try {
    await entered.ready;
    await fixture.waitForExpiry(s, expiry);
  } finally {
    release.release();
  }
  try {
    await expect(executing).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  expect(await fixture.session(s)).toMatchObject({ version: '1', revoked: false });
  const member = await fixture.seed.database.admin.query<{ name: string }>(
    'SELECT name FROM identity.users WHERE id=$1',
    [s.actorId],
  );
  expect(member.rows[0]?.name).toBe('Local auth actor');
});

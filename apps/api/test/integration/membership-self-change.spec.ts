import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { CurrentMembershipSelfChange } from '../../src/modules/identity/application/current-membership-self-change.facade.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import { LastOwnerError } from '../../src/modules/identity/domain/memberships.js';
import { openLocalAuthFixture } from '../fixtures/local-auth.js';
import {
  receiptCase,
  gate,
  selfState,
  changeOtherOwner,
  mutatePinnedState,
  nextReceiptInvocation,
  applyNameChange,
} from '../fixtures/membership-self-change.js';

let fixture: Awaited<ReturnType<typeof openLocalAuthFixture>>;
beforeAll(async () => {
  fixture = await openLocalAuthFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('pins an actual name-only change without reporting a terminal authority change', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: { name: 'Own new name' },
    });
    expect(await c.self.requireTerminalContext(scope, result.receipt)).toEqual({
      tenantId: c.scenario.tenantId,
      userId: c.scenario.actorId,
      membershipId: c.scenario.membershipId,
      authorityChanged: false,
    });
    expect(Object.keys(result.receipt)).toEqual([]);
    expect(Object.isFrozen(result.receipt)).toBe(true);
    c.self.finish(result.receipt);
    c.self.finish(result.receipt);
  };
  await c.executor.execute(c.workflow.intent);
  expect(await selfState(fixture, c.scenario)).toMatchObject({
    name: 'Own new name',
    config: '2',
    credential: '1',
    auth: '1',
    membership: '1',
    intents: 1,
  });
});

it('pins an actual password change with credential and auth revisions', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: {},
      password: 'synthetic-own-new-password',
    });
    expect((await c.self.requireTerminalContext(scope, result.receipt)).authorityChanged).toBe(
      true,
    );
    expect(result.member.credentialRevision).toBe(2n);
    expect(result.member.authRevision).toBe(2n);
    c.self.finish(result.receipt);
  };
  await c.executor.execute(c.workflow.intent);
  expect(await selfState(fixture, c.scenario)).toMatchObject({
    config: '2',
    credential: '2',
    auth: '2',
    membership: '1',
    intents: 1,
  });
});

it('derives authority change from actual membership flags and role', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: { hasOwnerGrant: false, role: 'manager' },
    });
    expect((await c.self.requireTerminalContext(scope, result.receipt)).authorityChanged).toBe(
      true,
    );
    expect(result.member.role).toBe('manager');
    c.self.finish(result.receipt);
  };
  await c.executor.execute(c.workflow.intent);
  expect(await selfState(fixture, c.scenario)).toMatchObject({ role: 'manager', membership: '2' });
});

it('retains actual sole-owner protection without publishing a receipt', async () => {
  const c = await receiptCase(fixture);
  await changeOtherOwner(fixture, c.scenario);
  c.workflow.action = async (scope) => {
    await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: { userEnabled: false, membershipEnabled: false },
    });
  };
  await expect(c.executor.execute(c.workflow.intent)).rejects.toBeInstanceOf(LastOwnerError);
  expect(await selfState(fixture, c.scenario)).toMatchObject({
    enabled: true,
    config: '1',
    intents: 0,
  });
});

it('denies another user before membership reads or writes', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const read = vi.spyOn(c.identity, 'findMembership');
    await expect(
      c.self.apply(scope, {
        userId: c.scenario.targetId,
        expectedConfigVersion: 1n,
        patch: { name: 'Forbidden' },
      }),
    ).rejects.toThrow();
    expect(read).not.toHaveBeenCalled();
    read.mockRestore();
  };
  await c.executor.execute(c.workflow.intent);
  expect(await selfState(fixture, c.scenario)).toMatchObject({ config: '1', intents: 0 });
});

it.each([null, undefined, 'receipt', {}, Object.freeze({ authorityChanged: true })])(
  'rejects forged receipt %s without exposing terminal context',
  async (receipt) => {
    const c = await receiptCase(fixture);
    c.workflow.action = async (scope) => {
      await expect(c.self.requireTerminalContext(scope, receipt)).rejects.toThrow();
      expect(() => {
        c.self.finish(receipt);
      }).not.toThrow();
    };
    await c.executor.execute(c.workflow.intent);
  },
);

it('denies finished receipt and copied scope while retaining same-scope revalidation', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: { name: 'Scoped' },
    });
    await c.self.requireTerminalContext(scope, result.receipt);
    await c.self.requireTerminalContext(scope, result.receipt);
    await expect(c.self.requireTerminalContext({ ...scope }, result.receipt)).rejects.toThrow();
    c.self.finish(result.receipt);
    await expect(c.self.requireTerminalContext(scope, result.receipt)).rejects.toThrow();
  };
  await c.executor.execute(c.workflow.intent);
});

it('denies a receipt from a closed prior transaction in a fresh scope', async () => {
  const c = await receiptCase(fixture);
  let receipt: object = {};
  let closed: TransactionScope | undefined;
  c.workflow.action = async (scope) => {
    closed = scope;
    receipt = (await applyNameChange(c, scope, 'Closed')).receipt;
  };
  await c.executor.execute(c.workflow.intent);
  if (!closed) throw new Error('Missing completed scope');
  await expect(c.self.requireTerminalContext(closed, receipt)).rejects.toThrow();
  const next = nextReceiptInvocation(fixture, c);
  next.workflow.action = async (scope) => {
    await expect(c.self.requireTerminalContext(scope, receipt)).rejects.toThrow();
  };
  await next.executor.execute(next.workflow.intent);
  c.self.finish(receipt);
});

it('detects actual poststate drift and rolls back all prior identity writes', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: { name: 'Pinned' },
    });
    await mutatePinnedState(c, scope);
    await c.self.requireTerminalContext(scope, result.receipt);
  };
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(await selfState(fixture, c.scenario)).toMatchObject({ config: '1', intents: 0 });
});

it('does not publish context after finish races an awaited actual membership read', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await applyNameChange(c, scope, 'Awaited');
    const entered = gate(),
      release = gate();
    const original = c.identity.findMembership.bind(c.identity);
    const read = vi.spyOn(c.identity, 'findMembership').mockImplementation(async (s, input) => {
      const member = await original(s, input);
      entered.release();
      await release.ready;
      return member;
    });
    const pending = c.self.requireTerminalContext(scope, result.receipt);
    await entered.ready;
    c.self.finish(result.receipt);
    release.release();
    await expect(pending).rejects.toThrow();
    read.mockRestore();
  };
  await c.executor.execute(c.workflow.intent);
});

it('retains ordinary admission rollback for self credential changes', async () => {
  const s = await fixture.seed();
  const self = new CurrentMembershipSelfChange(fixture.services.runner, fixture.services.identity);
  await expect(
    fixture.run(s, 'exclusive', async (scope) => {
      const result = await self.apply(scope, {
        userId: s.actorId,
        expectedConfigVersion: 1n,
        patch: {},
        password: 'synthetic-ordinary-self-password',
      });
      self.finish(result.receipt);
    }),
  ).rejects.toThrow();
  expect(await selfState(fixture, s)).toMatchObject({ config: '1', credential: '1', intents: 0 });
});

it('rolls back a staged password and intent when the outer finite operation fails', async () => {
  const c = await receiptCase(fixture);
  c.workflow.action = async (scope) => {
    const result = await c.self.apply(scope, {
      userId: c.scenario.actorId,
      expectedConfigVersion: 1n,
      patch: {},
      password: 'synthetic-rollback-self-password',
    });
    c.self.finish(result.receipt);
    throw new Error('Synthetic outer failure');
  };
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow('Synthetic outer failure');
  expect(await selfState(fixture, c.scenario)).toMatchObject({
    config: '1',
    credential: '1',
    intents: 0,
  });
});

it('requires an actual exclusive authority fence before reading identity state', async () => {
  const scenario = await fixture.seed();
  const self = new CurrentMembershipSelfChange(fixture.services.runner, fixture.services.identity);
  await fixture.run(scenario, 'shared', async (scope) => {
    const read = vi.spyOn(fixture.services.identity, 'findMembership');
    await expect(
      self.apply(scope, {
        userId: scenario.actorId,
        expectedConfigVersion: 1n,
        patch: { name: 'No shared write' },
      }),
    ).rejects.toThrow();
    expect(read).not.toHaveBeenCalled();
    read.mockRestore();
  });
});

it('denies foreign-tenant receipt use in another real scope of the same registry', async () => {
  const c = await receiptCase(fixture);
  let receipt: object = {};
  c.workflow.action = async (scope) => {
    receipt = (await applyNameChange(c, scope, 'Tenant-bound')).receipt;
  };
  await c.executor.execute(c.workflow.intent);
  const foreign = await fixture.seed();
  const next = nextReceiptInvocation(fixture, c, foreign);
  next.workflow.action = async (scope) => {
    await expect(c.self.requireTerminalContext(scope, receipt)).rejects.toThrow();
  };
  await next.executor.execute(next.workflow.intent);
  c.self.finish(receipt);
});

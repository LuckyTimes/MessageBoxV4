import { Logger } from '@nestjs/common';
import { DatabaseError } from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  openLocalAuthFixture,
  terminalCase,
  terminalState,
} from '../fixtures/identity-terminal-mutation.js';
import {
  CommitUnknownError,
  DatabaseUnavailableError,
} from '../../src/platform/database/transaction-runner.js';
import { sqlState } from '../../src/platform/database/transaction.js';

let fixture: Awaited<ReturnType<typeof openLocalAuthFixture>>;
beforeAll(async () => {
  fixture = await openLocalAuthFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('rolls back every effect on owning execute failure and preserves the original error despite cleanup failure', async () => {
  const c = await terminalCase(fixture);
  const failure = new Error('PRIVATE_WORKFLOW_ERROR');
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  c.workflow.cleanupThrows = true;
  c.workflow.action = async (scope) => {
    await c.workflow.revoke(scope);
    throw failure;
  };
  await expect(c.executor.execute(c.workflow.intent)).rejects.toBe(failure);
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
  expect(c.workflow.finishes).toBe(1);
  expect(log).toHaveBeenCalledExactlyOnceWith('Identity terminal cleanup contract violated');
  log.mockRestore();
});

it('rolls back both effects if final owning revalidation rejects', async () => {
  const c = await terminalCase(fixture);
  const failure = new Error('FINAL_RECEIPT_REJECTED');
  c.workflow.check = () =>
    c.workflow.validations === 2 ? Promise.reject(failure) : Promise.resolve();
  await expect(c.executor.execute(c.workflow.intent)).rejects.toBe(failure);
  expect(c.workflow.executions).toBe(1);
  expect(c.workflow.finishes).toBe(1);
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
});

it('keeps acknowledged COMMIT successful when synchronous cleanup violates its contract', async () => {
  const c = await terminalCase(fixture);
  c.workflow.cleanupThrows = true;
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  await expect(c.executor.execute(c.workflow.intent)).resolves.toBeUndefined();
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: true,
    version: '2',
    config: '2',
  });
  expect(c.workflow.finishes).toBe(1);
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(c.workflow.finishes).toBe(1);
  expect(log).toHaveBeenCalledExactlyOnceWith('Identity terminal cleanup contract violated');
  log.mockRestore();
});

it('classifies actual deferred COMMIT rejection as known rollback with one attempt', async () => {
  const c = await terminalCase(fixture);
  c.workflow.action = async (scope) => {
    await c.workflow.revoke(scope);
    await c.workflow.statement(
      scope,
      sql`CREATE TEMP TABLE terminal_deferred(value integer UNIQUE DEFERRABLE INITIALLY DEFERRED) ON COMMIT DROP`,
    );
    await c.workflow.statement(scope, sql`INSERT INTO terminal_deferred(value) VALUES(1),(1)`);
  };
  let failure: unknown;
  try {
    await c.executor.execute(c.workflow.intent);
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(DatabaseError);
  expect(failure).not.toBeInstanceOf(CommitUnknownError);
  expect(sqlState(failure)).toBe('23505');
  expect(c.workflow.executions).toBe(1);
  expect(c.workflow.finishes).toBe(1);
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
});

it('preserves CommitUnknownError after a real commit loses its ACK and cleanup throws without replay', async () => {
  const c = await terminalCase(fixture);
  c.workflow.cleanupThrows = true;
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  const original = fixture.database.pool.checkout.bind(fixture.database.pool);
  let injected = false;
  const checkoutSpy = vi
    .spyOn(fixture.database.pool, 'checkout')
    .mockImplementation(async (signal) => {
      const checkout = await original(signal);
      checkout.client.query = new Proxy(checkout.client.query, {
        apply(target, receiver, args): unknown {
          const result: unknown = Reflect.apply(target, receiver, args);
          if (args[0] !== 'COMMIT' || injected) return result;
          injected = true;
          if (!(result instanceof Promise)) throw new Error('Expected query promise');
          return result.then(() => {
            throw Object.assign(new Error('Synthetic lost ACK'), { code: 'ECONNRESET' });
          });
        },
      });
      return checkout;
    });
  try {
    await expect(c.executor.execute(c.workflow.intent)).rejects.toBeInstanceOf(CommitUnknownError);
    expect(injected).toBe(true);
    expect(c.workflow.executions).toBe(1);
    expect(c.workflow.finishes).toBe(1);
    expect(await terminalState(fixture, c.scenario)).toEqual({
      revoked: true,
      version: '2',
      config: '2',
    });
    await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
    expect(log).toHaveBeenCalledExactlyOnceWith('Identity terminal cleanup contract violated');
  } finally {
    checkoutSpy.mockRestore();
    log.mockRestore();
  }
});

it('retires aborted intent and prevents an awaited late continuation from writing or reacquiring authority', async () => {
  const c = await terminalCase(fixture);
  const entered = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const late = Promise.withResolvers<unknown>();
  c.workflow.action = async (scope) => {
    await c.workflow.revoke(scope);
    entered.resolve(undefined);
    await release.promise;
    try {
      await c.workflow.revoke(scope);
      late.resolve('unexpected success');
    } catch (error) {
      late.resolve(error);
      throw error;
    }
  };
  const controller = new AbortController();
  const pending = c.executor.execute(c.workflow.intent, controller.signal);
  const rejected = expect(pending).rejects.toBeInstanceOf(DatabaseUnavailableError);
  await entered.promise;
  controller.abort();
  await rejected;
  expect(c.workflow.finishes).toBe(1);
  expect(c.workflow.live).toBe(false);
  expect(() => c.workflow.resolve(c.workflow.intent)).toThrow();
  release.resolve(undefined);
  expect(await late.promise).toBeInstanceOf(DatabaseUnavailableError);
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(c.workflow.executions).toBe(1);
});

it('preserves acknowledged success even when cleanup and its diagnostic both throw', async () => {
  const c = await terminalCase(fixture);
  c.workflow.cleanupThrows = true;
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {
    throw new Error('PRIVATE_LOG_FAILURE');
  });
  try {
    await expect(c.executor.execute(c.workflow.intent)).resolves.toBeUndefined();
    expect(await terminalState(fixture, c.scenario)).toEqual({
      revoked: true,
      version: '2',
      config: '2',
    });
    expect(c.workflow.finishes).toBe(1);
  } finally {
    log.mockRestore();
  }
});
it('preserves original rejection even when cleanup and its diagnostic both throw', async () => {
  const c = await terminalCase(fixture);
  const failure = new Error('PRIVATE_ORIGINAL_FAILURE');
  c.workflow.cleanupThrows = true;
  c.workflow.action = () => Promise.reject(failure);
  const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {
    throw new Error('PRIVATE_LOG_FAILURE');
  });
  try {
    await expect(c.executor.execute(c.workflow.intent)).rejects.toBe(failure);
    expect(c.workflow.finishes).toBe(1);
    expect(await terminalState(fixture, c.scenario)).toEqual({
      revoked: false,
      version: '1',
      config: '1',
    });
  } finally {
    log.mockRestore();
  }
});

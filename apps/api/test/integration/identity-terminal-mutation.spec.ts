import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import {
  openLocalAuthFixture,
  terminalCase,
  terminalState,
  siblingSession,
} from '../fixtures/identity-terminal-mutation.js';
import {
  PinnedIdentityTerminalMutation,
  PostgresIdentityTerminalMutation,
} from '../../src/platform/database/identity-terminal-mutation.adapter.js';
import { DatabaseUnavailableError } from '../../src/platform/database/transaction-runner.js';
import { ScopeRegistry } from '../../src/platform/database/transaction.js';

let fixture: Awaited<ReturnType<typeof openLocalAuthFixture>>;
beforeAll(async () => {
  fixture = await openLocalAuthFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('commits exactly one technical effect and current session revoke on one backend', async () => {
  const c = await terminalCase(fixture);
  await c.executor.execute(c.workflow.intent);
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: true,
    version: '2',
    config: '2',
  });
  expect(c.workflow.validations).toBe(2);
  expect(c.workflow.executions).toBe(1);
  expect(c.workflow.finishes).toBe(1);
  expect(c.workflow.backendPids[0]).toBe(c.workflow.backendPids[1]);
  expect(c.workflow.scope).toBeDefined();
});

it('permits only original digest update and hides foreign tenant despite broad SQL', async () => {
  const c = await terminalCase(fixture);
  const sibling = await siblingSession(fixture, c.scenario);
  const foreign = await fixture.seed();
  c.workflow.action = async (scope) => {
    const result = await c.workflow.statement(
      scope,
      sql`UPDATE identity.local_auth_sessions SET revoked_at=now(),row_version=row_version+1 WHERE id IN (${c.scenario.sessionId},${sibling},${foreign.sessionId}) RETURNING id`,
    );
    expect(result.rows).toEqual([{ id: c.scenario.sessionId }]);
  };
  await c.executor.execute(c.workflow.intent);
  const rows = await fixture.database.admin.query<{ id: string; version: string }>(
    'SELECT id,row_version::text AS version FROM identity.local_auth_sessions WHERE id=ANY($1::uuid[]) ORDER BY id',
    [[sibling, foreign.sessionId]],
  );
  expect(rows.rows.map((row) => row.version)).toEqual(['1', '1']);
});

it('denies INSERT under terminate and rolls back the earlier current-session update', async () => {
  const c = await terminalCase(fixture);
  c.workflow.action = async (scope) => {
    await c.workflow.revoke(scope);
    await c.workflow.statement(
      scope,
      sql`INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) SELECT gen_random_uuid(),tenant_id,user_id,membership_id,token_hash,csrf_hash,1,1,1,1,expires_at FROM identity.local_auth_sessions WHERE id=${c.scenario.sessionId}`,
    );
  };
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
});

it('keeps ordinary runner unable to update session without terminate purpose', async () => {
  const c = await terminalCase(fixture);
  const result = await fixture.run(c.scenario, 'exclusive', (scope) =>
    fixture.services.tenantDatabase
      .resolve(scope, c.workflow.binding)
      .execute(
        sql`UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE id=${c.scenario.sessionId} RETURNING id`,
      ),
  );
  expect(result.rows).toEqual([]);
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
});

it('fails closed before checkout when registration is missing', async () => {
  const checkout = vi.spyOn(fixture.database.pool, 'checkout');
  const executor = new PostgresIdentityTerminalMutation(
    fixture.database.pool,
    new ScopeRegistry(),
    new PinnedIdentityTerminalMutation(),
  );
  await expect(executor.execute({})).rejects.toBeInstanceOf(DatabaseUnavailableError);
  expect(checkout).not.toHaveBeenCalled();
  checkout.mockRestore();
});

it('accepts same singleton registration but refuses replacement', async () => {
  const c = await terminalCase(fixture);
  const other = await terminalCase(fixture);
  expect(() => {
    c.registry.registerIdentityTerminalMutation(c.workflow);
  }).not.toThrow();
  expect(() => {
    c.registry.registerIdentityTerminalMutation(other.workflow);
  }).toThrow(DatabaseUnavailableError);
});

it.each([null, undefined, 5, 'intent', true])(
  'rejects non-object intent %s before checkout',
  async (intent) => {
    const c = await terminalCase(fixture);
    const checkout = vi.spyOn(fixture.database.pool, 'checkout');
    await expect(c.executor.execute(intent)).rejects.toBeInstanceOf(DatabaseUnavailableError);
    expect(checkout).not.toHaveBeenCalled();
    expect(c.workflow.finishes).toBe(0);
    checkout.mockRestore();
  },
);

it('rejects forged object and retires it before checkout', async () => {
  const c = await terminalCase(fixture);
  const checkout = vi.spyOn(fixture.database.pool, 'checkout');
  const forged = {};
  await expect(c.executor.execute(forged)).rejects.toThrow();
  await expect(c.executor.execute(forged)).rejects.toThrow();
  expect(checkout).not.toHaveBeenCalled();
  expect(c.workflow.finishes).toBe(1);
  checkout.mockRestore();
});

it('rejects malformed digest before checkout and finishes the owned intent', async () => {
  const c = await terminalCase(fixture);
  c.workflow.digest = 'not-a-digest';
  const checkout = vi.spyOn(fixture.database.pool, 'checkout');
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(checkout).not.toHaveBeenCalled();
  expect(c.workflow.finishes).toBe(1);
  checkout.mockRestore();
});

it.each(['tenant', 'actor', 'digest'])(
  'rejects changed %s during owning revalidation',
  async (field) => {
    const c = await terminalCase(fixture);
    c.workflow.check = () => {
      if (field === 'digest') c.workflow.digest = 'a'.repeat(64);
      if (field === 'tenant')
        c.workflow.binding = {
          ...c.workflow.binding,
          tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        };
      if (field === 'actor')
        c.workflow.binding = { ...c.workflow.binding, actorId: 'changed-actor' };
      return Promise.resolve();
    };
    await expect(c.executor.execute(c.workflow.intent)).rejects.toBeInstanceOf(
      DatabaseUnavailableError,
    );
    expect(c.workflow.executions).toBe(0);
    expect(c.workflow.finishes).toBe(1);
    expect(await terminalState(fixture, c.scenario)).toEqual({
      revoked: false,
      version: '1',
      config: '1',
    });
  },
);

it('rejects a concurrent duplicate without finishing the active invocation', async () => {
  const c = await terminalCase(fixture);
  const entered = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  c.workflow.check = async () => {
    entered.resolve(undefined);
    await release.promise;
  };
  const pending = c.executor.execute(c.workflow.intent);
  await entered.promise;
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(c.workflow.finishes).toBe(0);
  release.resolve(undefined);
  await pending;
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(c.workflow.executions).toBe(1);
  expect(c.workflow.finishes).toBe(1);
});

it.each(['closed', 'child-active', 'actor-mismatch', 'expired'])(
  'rejects %s scope before work',
  async (fault) => {
    const c = await terminalCase(fixture);
    c.workflow.check = (scope) => {
      const entry = c.scopes.entry(scope);
      if (fault === 'closed') c.scopes.close(scope);
      if (fault === 'child-active') entry.childActive = true;
      if (fault === 'actor-mismatch')
        c.scopes.register(scope, { ...entry, binding: { ...entry.binding, actorId: 'changed' } });
      if (fault === 'expired') c.scopes.register(scope, { ...entry, deadline: 0 });
      return Promise.resolve();
    };
    await expect(c.executor.execute(c.workflow.intent)).rejects.toBeInstanceOf(
      DatabaseUnavailableError,
    );
    expect(c.workflow.executions).toBe(0);
    expect(c.workflow.finishes).toBe(1);
  },
);

it('closes scope after success and resets session action/digest on pool reuse', async () => {
  const c = await terminalCase(fixture);
  await c.executor.execute(c.workflow.intent);
  const scope = c.workflow.scope;
  if (!scope) throw new Error('No captured scope');
  expect(() => c.scopes.entry(scope)).toThrow(DatabaseUnavailableError);
  const checkout = await fixture.database.pool.checkout(new AbortController().signal);
  const result = await checkout.client.query<{
    action: string | null;
    digest: string | null;
    tenant: string | null;
  }>(
    "SELECT nullif(current_setting('messagebox.session_action',true),'') AS action,nullif(current_setting('messagebox.session_write_sha256',true),'') AS digest,nullif(current_setting('messagebox.tenant_id',true),'') AS tenant",
  );
  expect(result.rows).toEqual([{ action: null, digest: null, tenant: null }]);
  await fixture.database.pool.release(checkout);
});

it('rejects non-string digest even when it coerces to a valid hex digest', async () => {
  const c = await terminalCase(fixture);
  const proxy = new Proxy(c.workflow, {
    get(target, property, receiver): unknown {
      if (property === 'sessionDigest') return () => ({ toString: () => c.workflow.digest });
      return Reflect.get(target, property, receiver);
    },
  });
  const registry = new PinnedIdentityTerminalMutation();
  registry.registerIdentityTerminalMutation(proxy);
  const executor = new PostgresIdentityTerminalMutation(fixture.database.pool, c.scopes, registry);
  const checkout = vi.spyOn(fixture.database.pool, 'checkout');
  await expect(executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(checkout).not.toHaveBeenCalled();
  expect(c.workflow.finishes).toBe(1);
  checkout.mockRestore();
});
it('rejects changing the original token digest under terminate WITH CHECK', async () => {
  const c = await terminalCase(fixture);
  c.workflow.action = async (scope) => {
    await c.workflow.revoke(scope);
    await c.workflow.statement(
      scope,
      sql`UPDATE identity.local_auth_sessions SET token_hash=decode(repeat('ab',32),'hex') WHERE id=${c.scenario.sessionId}`,
    );
  };
  await expect(c.executor.execute(c.workflow.intent)).rejects.toThrow();
  expect(await terminalState(fixture, c.scenario)).toEqual({
    revoked: false,
    version: '1',
    config: '1',
  });
});

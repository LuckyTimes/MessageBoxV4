import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { CommitUnknownError } from '#platform/database/transaction-runner';
import {
  openSelfWorkflowFixture,
  selfCommand,
  workflowState,
  installWriteFault,
  currentMember,
} from '../fixtures/membership-self-mutation-fault.js';
import { terminalHeaders } from '../fixtures/local-membership-terminal-session.js';
let fixture: Awaited<ReturnType<typeof openSelfWorkflowFixture>>;
beforeAll(async () => {
  fixture = await openSelfWorkflowFixture();
});
afterAll(async () => {
  await fixture.close();
});

it.each(['credential', 'intent', 'audit', 'revoke'] as const)(
  'rolls back actual %s write failure and retains usable old credentials and session',
  async (stage) => {
    const s = await fixture.scenario();
    const before = await workflowState(fixture, s);
    const drop = await installWriteFault(fixture, s, stage);
    try {
      await expect(
        fixture.useCase.execute(
          terminalHeaders(s),
          selfCommand(s, { password: 'synthetic-failed-self-password' }),
        ),
      ).rejects.toThrow();
    } finally {
      await drop();
    }
    expect(await workflowState(fixture, s)).toEqual(before);
    expect((await currentMember(fixture, s))?.credentialRevision).toBe(1n);
    const proof = await fixture.terminal.core.identity.verifyLocalCredential({
      candidateTenantId: s.tenantId,
      email: s.actorId + '@example.invalid',
      password: 'synthetic-local-auth-password',
    });
    expect(fixture.terminal.core.identity.resolveCredential(proof).userId).toBe(s.actorId);
  },
);
it('does not return a staged outcome when a real COMMIT loses its acknowledgement', async () => {
  const s = await fixture.scenario();
  const original = fixture.audit.execute.bind(fixture.audit);
  let injected = false;
  const take = vi.spyOn(fixture.workflow, 'takeResult');
  const audit = vi
    .spyOn(fixture.audit, 'execute')
    .mockImplementation(async (scope, binding, event) => {
      const outcome = await original(scope, binding, event);
      const client = fixture.terminal.core.scopes.entry(scope).checkout.client;
      client.query = new Proxy(client.query, {
        apply(target, receiver, args): unknown {
          const result: unknown = Reflect.apply(target, receiver, args);
          if (args[0] !== 'COMMIT' || injected) return result;
          injected = true;
          if (!(result instanceof Promise)) throw new Error('Expected commit promise');
          return result.then(() => {
            throw Object.assign(new Error('Synthetic ACK loss'), { code: 'ECONNRESET' });
          });
        },
      });
      return outcome;
    });
  try {
    await expect(
      fixture.useCase.execute(
        terminalHeaders(s),
        selfCommand(s, { password: 'synthetic-unknown-self-password' }),
      ),
    ).rejects.toBeInstanceOf(CommitUnknownError);
    expect(injected).toBe(true);
    expect(take).not.toHaveBeenCalled();
    expect(await workflowState(fixture, s)).toMatchObject({
      config: '2',
      credential: '2',
      auth: '2',
      revoked: true,
      intents: 1,
      audit: 1,
    });
  } finally {
    audit.mockRestore();
    take.mockRestore();
  }
});
it('does not publish staged identity or session state after actual deferred COMMIT rejection', async () => {
  const s = await fixture.scenario();
  const before = await workflowState(fixture, s);
  const original = fixture.audit.execute.bind(fixture.audit);
  const take = vi.spyOn(fixture.workflow, 'takeResult');
  const audit = vi
    .spyOn(fixture.audit, 'execute')
    .mockImplementation(async (scope, binding, event) => {
      const outcome = await original(scope, binding, event);
      const db = fixture.terminal.core.database.resolve(scope, binding);
      await db.execute(
        sql`CREATE TEMP TABLE self_commit_failure(v integer UNIQUE DEFERRABLE INITIALLY DEFERRED) ON COMMIT DROP`,
      );
      await db.execute(sql`INSERT INTO self_commit_failure(v) VALUES(1),(1)`);
      return outcome;
    });
  try {
    await expect(
      fixture.useCase.execute(
        terminalHeaders(s),
        selfCommand(s, { password: 'synthetic-commit-failed-password' }),
      ),
    ).rejects.toMatchObject({ code: '23505' });
    expect(take).not.toHaveBeenCalled();
    expect(await workflowState(fixture, s)).toEqual(before);
    expect((await currentMember(fixture, s))?.configVersion).toBe(1n);
  } finally {
    audit.mockRestore();
    take.mockRestore();
  }
});
it('refuses a revoked actor before changing identity audit or session state', async () => {
  const s = await fixture.scenario();
  await fixture.terminal.seed.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE id=$1',
    [s.sessionId],
  );
  const before = await workflowState(fixture, s);
  await expect(
    fixture.useCase.execute(terminalHeaders(s), selfCommand(s, { name: 'Denied' })),
  ).rejects.toThrow();
  expect(await workflowState(fixture, s)).toEqual(before);
});

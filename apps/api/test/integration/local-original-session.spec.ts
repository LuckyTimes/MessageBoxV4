import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CurrentLocalOriginalSession } from '../../src/modules/identity/application/local-original-session.facade.js';
import { parseLocalCredential } from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import { terminalHeaders } from '../fixtures/local-membership-terminal-session.js';
import {
  fixture,
  origin,
  mutations,
  initialize,
  cleanup,
  capture,
  setup,
  verify,
  logout,
} from '../fixtures/local-original-session.js';
beforeAll(initialize);
afterAll(cleanup);

it('captures one genuine mutation session without exporting cookie or token hash and recovers after a new facade instance', async () => {
  const { s, driver, reference } = await setup();
  expect(reference.sessionId).toBe(s.sessionId);
  expect(reference.sessionId).not.toBe(driver.sessionId);
  expect(Object.isFrozen(reference)).toBe(true);
  expect(JSON.stringify(reference)).not.toContain(s.cookie);
  expect(JSON.stringify(reference)).not.toContain(parseLocalCredential(s.cookie).credentialHash);
  const c = fixture.terminal.core;
  const restarted = new CurrentLocalOriginalSession(c.authentication, c.reader, c.runner);
  const proof = restarted.recover(JSON.parse(JSON.stringify(reference)));
  await fixture.terminal.run(driver, 'shared', (scope) => restarted.revalidate(scope, proof));
  expect(restarted.resolve(proof)).toEqual({ tenantId: s.tenantId, actorId: s.actorId });
});

it('preserves multiple actual password logins while revoking exactly the originating login', async () => {
  const s = await fixture.terminal.scenario();
  const first = await fixture.services.login.execute(await fixture.input(s));
  const other = await fixture.services.login.execute(await fixture.input(s));
  const original = {
    ...s,
    cookie: first.credential,
    sessionId: (await fixture.services.restore.execute(first.credential)).principal.sessionId,
  };
  const driver = { ...s, cookie: other.credential };
  const ref = await capture(original);
  await logout(original);
  await expect(verify(driver, ref)).rejects.toThrow();
  expect((await fixture.services.restore.execute(other.credential)).principal.userId).toBe(
    s.actorId,
  );
});

it('keeps original authority after a different concurrent session logs out', async () => {
  const { s, driver, reference } = await setup();
  await logout(driver);
  await expect(verify(s, reference)).resolves.toBeUndefined();
});

it.each(['tenantId', 'userId', 'membershipId', 'sessionId'] as const)(
  'rejects forged immutable %s without session substitution',
  async (key) => {
    const { driver, reference } = await setup();
    await expect(verify(driver, { ...reference, [key]: randomUUID() })).rejects.toThrow();
  },
);
it.each(['credentialRevision', 'authRevision', 'membershipRevision', 'rowVersion'] as const)(
  'rejects forged %s',
  async (key) => {
    const { driver, reference } = await setup();
    await expect(verify(driver, { ...reference, [key]: '2' })).rejects.toThrow();
  },
);
it.each([undefined, null, {}, { sessionId: randomUUID() }, { version: 0 }, { purpose: 'cabinet' }])(
  'rejects legacy missing or malformed provenance %#',
  (input) => {
    expect(() => origin.recover(input)).toThrow();
  },
);
it('rejects integrity forgery, expiry extension and unexpected raw credential fields', async () => {
  const { driver, reference } = await setup();
  await expect(verify(driver, { ...reference, integrity: '00'.repeat(32) })).rejects.toThrow();
  await expect(
    verify(driver, { ...reference, expiresAt: '2099-01-01T00:00:00.000000Z' }),
  ).rejects.toThrow();
  expect(() => origin.recover({ ...reference, cookie: driver.cookie })).toThrow();
});
it('does not grant cookie or integration authority to parsed worker handles, clones or plain references', async () => {
  const { reference } = await setup();
  const proof = origin.recover(reference);
  expect(() => fixture.terminal.core.authentication.resolve(proof)).toThrow();
  expect(() => fixture.terminal.core.authentication.resolve(reference)).toThrow();
  expect(() => origin.resolve({ ...proof })).toThrow();
  expect(origin.owns(reference)).toBe(false);
});
it('rejects reference use under another genuine tenant and rejects a cloned or closed scope', async () => {
  const { driver, reference } = await setup(),
    foreign = await fixture.terminal.scenario();
  await expect(verify(foreign, reference)).rejects.toThrow();
  const proof = origin.recover(reference);
  let closed: TransactionScope | undefined;
  await fixture.terminal.run(driver, 'shared', async (scope) => {
    closed = scope;
    await expect(origin.revalidate({ ...scope }, proof)).rejects.toThrow();
  });
  if (!closed) throw new Error('Missing closed scope');
  await expect(origin.revalidate(closed, proof)).rejects.toThrow();
});
it('requires a genuine current mutation proof for capture and rejects a finished one', async () => {
  const s = await fixture.terminal.scenario();
  await fixture.terminal.run(s, 'shared', async (scope, cookieProof) => {
    await expect(origin.capture(scope, cookieProof)).rejects.toThrow();
    await expect(origin.capture(scope, {})).rejects.toThrow();
  });
  const intent = await mutations.prepare(terminalHeaders(s));
  mutations.finish(intent);
  await fixture.terminal.run(s, 'shared', async (scope) => {
    await expect(origin.capture(scope, intent)).rejects.toThrow();
  });
});
it('rechecks CSRF under the capture transaction', async () => {
  const s = await fixture.terminal.scenario();
  const intent = await mutations.prepare(terminalHeaders(s));
  await fixture.terminal.seed.database.admin.query(
    'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2',
    [Buffer.alloc(32), s.sessionId],
  );
  try {
    await expect(
      fixture.terminal.core.runner.run(
        {
          admission: mutations.proof(intent),
          operationId: randomUUID(),
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId: s.tenantId,
              resourceId: s.tenantId,
              mode: 'shared',
            },
          ],
        },
        (scope) => origin.capture(scope, mutations.proof(intent)),
      ),
    ).rejects.toThrow();
  } finally {
    mutations.finish(intent);
  }
});

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { LocalMutationHeaders, LocalReadMutationSessionFacade } from '#modules/identity';
import { createLocalCredential } from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { MessageBoxLocalLogoutResponse } from '@app/contracts';
import { openLocalAuthSecurityHttp } from '../fixtures/local-auth-acceptance-http.js';
import type { LocalAuthScenario } from '../fixtures/local-auth.js';
import { terminalHeaders, terminalOrigin } from '../fixtures/local-membership-terminal-session.js';
import {
  openLocalMutationFixture,
  type LocalMutationFixture,
} from '../fixtures/local-mutation-session.js';

let fixture: LocalMutationFixture;
let sessions: LocalReadMutationSessionFacade;

beforeAll(async () => {
  fixture = await openLocalMutationFixture();
  sessions = fixture.facade;
});
afterAll(async () => {
  await fixture.close();
});

async function revokeSession(scenario: LocalAuthScenario): Promise<void> {
  const result = await fixture.base.seed.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp(), row_version=row_version+1 WHERE id=$1',
    [scenario.sessionId],
  );
  expect(result.rowCount).toBe(1);
}

it('returns only the same refusal for revoked, deleted and unknown pairs', async () => {
  const scenario = await fixture.scenario();
  const headers = terminalHeaders(scenario);
  await revokeSession(scenario);
  const before = await fixture.session(scenario);
  expect(before.revoked).toBe(true);
  const revoked = await sessions.prepareRead(headers);
  expect(await fixture.session(scenario)).toEqual(before);
  expect(() => sessions.proof(revoked)).toThrow();
  expect(() => sessions.resolve(revoked)).toThrow();
  await fixture.base.seed.database.admin.query(
    'DELETE FROM identity.local_auth_sessions WHERE id=$1',
    [scenario.sessionId],
  );
  const deleted = await sessions.prepareRead(headers);
  const credential = createLocalCredential(scenario.tenantId);
  const unknown = await sessions.prepareRead({
    ...headers,
    cookie: 'mb_session=' + credential,
    csrfToken: deriveLocalSessionCsrf(credential),
  });

  expect(revoked).toStrictEqual({ kind: 'read_session_unavailable' });
  expect(deleted).toStrictEqual(revoked);
  expect(unknown).toStrictEqual(revoked);
});

it('classifies the old pair after a confirmed logout through the actual HTTP endpoint', async () => {
  const auth = await openLocalAuthSecurityHttp();
  try {
    const logged = await auth.member();
    const response = await fetch(auth.http.origin + '/api/v1/auth/logout', {
      method: 'POST',
      headers: auth.http.headers(logged),
      body: '{}',
    });
    expect(response.status).toBe(200);
    expect(MessageBoxLocalLogoutResponse.parse(await response.json())).toMatchObject({
      revocation: 'confirmed',
    });
    const headers = {
      cookie: logged.cookie,
      csrfToken: logged.csrf,
      origin: terminalOrigin,
      authorization: undefined,
    };

    await expect(sessions.prepareRead(headers)).resolves.toStrictEqual({
      kind: 'read_session_unavailable',
    });
    await expect(sessions.prepare(headers)).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
  } finally {
    await auth.close();
  }
}, 15_000);

it.each(['active', 'revoked', 'missing'] as const)(
  'denies a missing, malformed or other-tenant CSRF on a %s session',
  async (state) => {
    const scenario = await fixture.scenario();
    const other = await fixture.scenario();
    if (state === 'revoked') await revokeSession(scenario);
    if (state === 'missing') {
      await fixture.base.seed.database.admin.query(
        'DELETE FROM identity.local_auth_sessions WHERE id=$1',
        [scenario.sessionId],
      );
    }
    const headers = terminalHeaders(scenario);
    const denied = { code: 'ACCESS_DENIED' };

    await expect(sessions.prepareRead({ ...headers, csrfToken: undefined })).rejects.toMatchObject(
      denied,
    );
    await expect(sessions.prepareRead({ ...headers, csrfToken: 'invalid' })).rejects.toMatchObject(
      denied,
    );
    await expect(
      sessions.prepareRead({ ...headers, csrfToken: terminalHeaders(other).csrfToken }),
    ).rejects.toMatchObject(denied);
  },
);

it.each<[string, Partial<LocalMutationHeaders>, string]>([
  ['missing Origin', { origin: undefined }, 'ACCESS_DENIED'],
  ['null Origin', { origin: 'null' }, 'ACCESS_DENIED'],
  ['foreign Origin', { origin: 'https://foreign.invalid' }, 'ACCESS_DENIED'],
  ['Authorization', { authorization: 'Bearer synthetic' }, 'ACCESS_DENIED'],
  ['duplicate cookies', { cookie: 'mb_session=first; mb_session=second' }, 'ACCESS_DENIED'],
  ['empty cookie', { cookie: 'mb_session=' }, 'ACCESS_DENIED'],
  ['missing cookie', { cookie: undefined }, 'SESSION_UNAVAILABLE'],
  ['malformed credential', { cookie: 'mb_session=invalid' }, 'SESSION_UNAVAILABLE'],
])('rejects %s before classifying an unknown pair', async (_name, overrides, code) => {
  const scenario = await fixture.scenario();
  const credential = createLocalCredential(scenario.tenantId);
  const lookup = vi.spyOn(fixture.base.core.reader, 'findCandidate');
  try {
    await expect(
      sessions.prepareRead({
        ...terminalHeaders(scenario),
        cookie: 'mb_session=' + credential,
        csrfToken: deriveLocalSessionCsrf(credential),
        ...overrides,
      }),
    ).rejects.toMatchObject({ code });
    expect(lookup).not.toHaveBeenCalled();
  } finally {
    lookup.mockRestore();
  }
});

it('requires the stored CSRF digest before issuing any proof for an active row', async () => {
  const scenario = await fixture.scenario();
  const createProof = vi.spyOn(fixture.base.core.authentication, 'createMutationProof');
  try {
    await fixture.replaceCsrf(scenario);
    await expect(sessions.prepareRead(terminalHeaders(scenario))).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    expect(createProof).not.toHaveBeenCalled();
  } finally {
    createProof.mockRestore();
  }
});

it('commits with an admitted read proof and preserves the existing denial after a later revocation', async () => {
  const scenario = await fixture.scenario();
  const headers = terminalHeaders(scenario);
  const first = await sessions.prepareRead(headers);
  if (first.kind !== 'prepared') throw new Error('Expected a read intent');
  const committed = randomUUID();
  try {
    expect(sessions.resolve(first.intent)).toEqual({
      tenantId: scenario.tenantId,
      actorId: scenario.actorId,
    });
    await fixture.run(scenario, first.intent, (scope) => fixture.write(scope, scenario, committed));
  } finally {
    sessions.finish(first.intent);
  }
  const second = await sessions.prepareRead(headers);
  if (second.kind !== 'prepared') throw new Error('Expected a second read intent');
  const denied = randomUUID();
  try {
    await revokeSession(scenario);
    await expect(
      fixture.run(scenario, second.intent, (scope) => fixture.write(scope, scenario, denied)),
    ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
    await expect(sessions.prepareRead(headers)).resolves.toStrictEqual({
      kind: 'read_session_unavailable',
    });
  } finally {
    sessions.finish(second.intent);
  }
  expect(await fixture.count(committed)).toBe(1);
  expect(await fixture.count(denied)).toBe(0);
});

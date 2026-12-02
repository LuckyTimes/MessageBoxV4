import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MessageBoxPlatformSessionResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalLogoutResponse,
} from '@app/contracts';
import {
  openPlatformHttpFixture,
  type PlatformHttpFixture,
} from '../fixtures/platform-auth-http.js';
let fixture: PlatformHttpFixture;
beforeAll(async () => {
  fixture = await openPlatformHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
function cookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique response cookie');
  return value;
}
function get(path: string, headers: Readonly<Record<string, string>> = {}) {
  return fetch(fixture.origin + '/api/v1/platform/auth/' + path, { headers });
}
function post(path: string, body: unknown, headers: Readonly<Record<string, string>>) {
  return fetch(fixture.origin + '/api/v1/platform/auth/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
    body: JSON.stringify(body),
  });
}
async function bootstrap() {
  const response = await get('bootstrap');
  expect(response.status).toBe(200);
  return {
    cookie: cookie(response, 'mb_platform_bootstrap'),
    csrfToken: MessageBoxLocalBootstrapResponse.parse(await response.json()).csrfToken,
  };
}
type Principal = Awaited<ReturnType<PlatformHttpFixture['seed']>>;
async function issue(principal: Principal, predecessor = '') {
  const anonymous = await bootstrap();
  return post(
    'login',
    { email: principal.email, password: principal.password },
    {
      cookie: anonymous.cookie + (predecessor ? '; ' + predecessor : ''),
      'x-csrf-token': anonymous.csrfToken,
    },
  );
}
async function login(principal?: Principal) {
  const selected = principal ?? (await fixture.seed());
  const response = await issue(selected);
  expect(response.status).toBe(200);
  const session = MessageBoxPlatformSessionResponse.parse(await response.json());
  if (session.state !== 'authenticated') throw new Error('Expected authenticated session');
  return {
    principal: selected,
    session,
    cookie: cookie(response, 'mb_platform_session'),
    response,
  };
}
it('boots real IdentityModule and preserves anonymous bootstrap without granting a session', async () => {
  const anonymous = await bootstrap();
  const response = await get('bootstrap', { cookie: anonymous.cookie });
  expect(response.status).toBe(200);
  expect(cookie(response, 'mb_platform_bootstrap')).toBe(anonymous.cookie);
  expect(MessageBoxLocalBootstrapResponse.parse(await response.json()).csrfToken).toBe(
    anonymous.csrfToken,
  );
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('set-cookie')).toContain('HttpOnly; SameSite=Lax');
  expect(await (await get('session', { cookie: anonymous.cookie })).json()).toEqual({
    state: 'anonymous',
  });
});
it('issues a committed p1 session and restores identical current principal and expiry', async () => {
  const result = await login();
  expect(result.cookie).toMatch(/^mb_platform_session=p1\./);
  expect(result.response.headers.get('set-cookie')).toContain(
    'Path=/api/v1/platform; HttpOnly; SameSite=Lax',
  );
  expect(cookie(result.response, 'mb_platform_bootstrap')).toBe('mb_platform_bootstrap=');
  const response = await get('session', { cookie: result.cookie });
  expect(response.status).toBe(200);
  expect(MessageBoxPlatformSessionResponse.parse(await response.json())).toEqual(result.session);
  expect(result.session.principal.principalId).toBe(result.principal.id);
  expect(response.headers.get('set-cookie')).toBeNull();
  const stored = await fixture.database.admin.query<{ bounded: boolean }>(
    "SELECT expires_at <= created_at + interval '12 hours' AS bounded FROM identity.platform_auth_sessions WHERE id=$1",
    [result.session.principal.sessionId],
  );
  expect(stored.rows).toEqual([{ bounded: true }]);
});
it('revokes logout, rejects restore and confirms repeated logout without resurrection', async () => {
  const result = await login();
  const headers = { cookie: result.cookie, 'x-csrf-token': result.session.csrfToken };
  const response = await post('logout', {}, headers);
  expect(response.status).toBe(200);
  expect(MessageBoxLocalLogoutResponse.parse(await response.json()).revocation).toBe('confirmed');
  expect(cookie(response, 'mb_platform_session')).toBe('mb_platform_session=');
  expect((await get('session', { cookie: result.cookie })).status).toBe(401);
  expect((await post('logout', {}, headers)).status).toBe(200);
});
it('atomically revokes a same-principal predecessor when rotating login', async () => {
  const previous = await login();
  const next = await issue(previous.principal, previous.cookie);
  expect(next.status).toBe(200);
  expect((await get('session', { cookie: previous.cookie })).status).toBe(401);
  expect((await get('session', { cookie: cookie(next, 'mb_platform_session') })).status).toBe(200);
});
it('leaves a different-principal predecessor unchanged after independent login', async () => {
  const previous = await login();
  const next = await issue(await fixture.seed(), previous.cookie);
  expect(next.status).toBe(200);
  expect((await get('session', { cookie: previous.cookie })).status).toBe(200);
  expect((await get('session', { cookie: cookie(next, 'mb_platform_session') })).status).toBe(200);
});
it('allows only one concurrent login to consume the same bootstrap', async () => {
  const principal = await fixture.seed();
  const anonymous = await bootstrap();
  const headers = { cookie: anonymous.cookie, 'x-csrf-token': anonymous.csrfToken };
  const body = { email: principal.email, password: principal.password };
  const results = await Promise.all([post('login', body, headers), post('login', body, headers)]);
  expect(results.map((response) => response.status).sort()).toEqual([200, 401]);
  const rows = await fixture.database.admin.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM identity.platform_auth_sessions WHERE principal_id=$1',
    [principal.id],
  );
  expect(rows.rows).toEqual([{ count: 1 }]);
});
it('denies wrong password without issuing cookies or exposing password', async () => {
  const principal = await fixture.seed();
  const anonymous = await bootstrap();
  const response = await post(
    'login',
    { email: principal.email, password: 'PRIVATE_WRONG_PASSWORD' },
    { cookie: anonymous.cookie, 'x-csrf-token': anonymous.csrfToken },
  );
  expect(response.status).toBe(401);
  expect(response.headers.get('set-cookie')).toBeNull();
  expect(await response.text()).not.toContain('PRIVATE_WRONG_PASSWORD');
});
it('denies missing and cross-bootstrap CSRF before issuing a cookie', async () => {
  const principal = await fixture.seed();
  const first = await bootstrap();
  const second = await bootstrap();
  const body = { email: principal.email, password: principal.password };
  expect((await post('login', body, { cookie: first.cookie })).status).toBe(401);
  const response = await post('login', body, {
    cookie: first.cookie,
    'x-csrf-token': second.csrfToken,
  });
  expect(response.status).toBe(401);
  expect(response.headers.get('set-cookie')).toBeNull();
});
it('denies stale session CSRF without revoking a current session', async () => {
  const first = await login();
  const second = await login(first.principal);
  expect(
    (await post('logout', {}, { cookie: second.cookie, 'x-csrf-token': first.session.csrfToken }))
      .status,
  ).toBe(401);
  expect((await get('session', { cookie: second.cookie })).status).toBe(200);
});
it('rejects foreign and null Origin and missing POST Origin', async () => {
  expect((await get('bootstrap', { origin: 'https://foreign.invalid' })).status).toBe(403);
  expect((await get('bootstrap', { origin: 'null' })).status).toBe(403);
  const response = await fetch(fixture.origin + '/api/v1/platform/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  expect(response.status).toBe(403);
});
it('rejects bearer and duplicate cookie credentials without cookie fallback', async () => {
  const result = await login();
  expect(
    (await get('session', { cookie: result.cookie, authorization: 'Bearer invalid' })).status,
  ).toBe(403);
  expect(
    (await get('session', { cookie: result.cookie, authorization: 'Bearer one, Bearer two' }))
      .status,
  ).toBe(403);
  expect((await get('session', { cookie: result.cookie + '; ' + result.cookie })).status).toBe(403);
});
it('rejects bootstrap and tenant cookie namespaces presented as platform session', async () => {
  const anonymous = await bootstrap();
  const credential = anonymous.cookie.slice(anonymous.cookie.indexOf('=') + 1);
  expect((await get('session', { cookie: 'mb_platform_session=' + credential })).status).toBe(401);
  expect(
    (await get('session', { cookie: 'mb_platform_session=b1.' + 'A'.repeat(43) })).status,
  ).toBe(401);
  expect(
    (await get('session', { cookie: 'mb_platform_session=c1.' + 'A'.repeat(43) })).status,
  ).toBe(401);
});
it('denies a committed disabled principal on the next restore', async () => {
  const result = await login();
  await fixture.database.admin.query(
    'UPDATE identity.platform_principals SET enabled=false WHERE id=$1',
    [result.principal.id],
  );
  expect((await get('session', { cookie: result.cookie })).status).toBe(401);
});
it('denies a committed revoked grant on the next restore', async () => {
  const result = await login();
  await fixture.database.admin.query(
    'UPDATE identity.platform_grants SET enabled=false,grant_revision=grant_revision+1 WHERE principal_id=$1',
    [result.principal.id],
  );
  expect((await get('session', { cookie: result.cookie })).status).toBe(401);
});
it('denies sessions after committed credential revision change', async () => {
  const result = await login();
  await fixture.database.admin.query(
    'UPDATE identity.platform_principals SET credential_revision=credential_revision+1 WHERE id=$1',
    [result.principal.id],
  );
  expect((await get('session', { cookie: result.cookie })).status).toBe(401);
});
it('denies sessions after committed auth revision change', async () => {
  const result = await login();
  await fixture.database.admin.query(
    'UPDATE identity.platform_principals SET auth_revision=auth_revision+1 WHERE id=$1',
    [result.principal.id],
  );
  expect((await get('session', { cookie: result.cookie })).status).toBe(401);
});
it('denies expired sessions without extending their expiry', async () => {
  const result = await login();
  await fixture.database.admin.query(
    "UPDATE identity.platform_auth_sessions SET created_at=statement_timestamp()-interval '13 hours',expires_at=statement_timestamp()-interval '1 hour' WHERE id=$1",
    [result.session.principal.sessionId],
  );
  expect((await get('session', { cookie: result.cookie })).status).toBe(401);
});
it('rejects malformed request body without reflecting private input', async () => {
  const response = await post('login', { password: 'PRIVATE_PASSWORD', extra: true }, {});
  expect(response.status).toBe(400);
  expect(await response.text()).not.toContain('PRIVATE_PASSWORD');
});

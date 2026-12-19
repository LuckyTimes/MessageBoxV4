import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxLocalSessionResponse, MessageBoxApiError } from '@app/contracts';
import {
  openLocalAuthSecurityHttp,
  compiledSelfClosure,
  acceptanceOrigin,
  type LocalAuthSecurityHttp,
} from '../fixtures/local-auth-acceptance-http.js';
let fixture: LocalAuthSecurityHttp;
let before: Record<string, string>;
const directory = '.cache/messagebox-v4/MB4-026';
const evidence = directory + '/security-' + randomUUID();
beforeAll(async () => {
  await mkdir(directory, { recursive: true });
  await mkdir(evidence);
  before = await compiledSelfClosure();
  await writeFile(evidence + '/before.json', JSON.stringify(before));
  fixture = await openLocalAuthSecurityHttp();
});
afterAll(async () => {
  await fixture.close();
  const after = await compiledSelfClosure();
  await writeFile(evidence + '/after.json', JSON.stringify(after));
  expect(after).toEqual(before);
});
it.each([
  ['anonymous', false, false, 401],
  ['anonymous', false, true, 401],
  ['anonymous', true, false, 403],
  ['anonymous', true, true, 403],
  ['enabled', true, false, 403],
  ['enabled', true, true, 403],
  ['disabled', false, false, 401],
  ['disabled', false, true, 401],
  ['disabled', true, false, 403],
  ['disabled', true, true, 403],
] as const)(
  'enforces %s bearer=%s write=%s on a real protected resource',
  async (state, bearer, write, status) => {
    const s = await fixture.subject(state);
    const before = await fixture.persisted(s.scenario);
    const response = await fixture.resource(s, write, bearer);
    expect(response.status).toBe(status);
    const body = await response.text();
    expect(body).not.toContain(s.scenario.actorId);
    expect(body).not.toContain(s.scenario.tenantId);
    expect(await fixture.persisted(s.scenario)).toEqual(before);
  },
);
it('resolves equal emails in two selected tenants without mixing their current principals', async () => {
  const first = await fixture.http.access.seed(),
    second = await fixture.http.access.seed();
  const email = randomUUID() + '@example.invalid';
  await fixture.http.access.database.admin.query(
    'UPDATE identity.users SET email=$1 WHERE id=ANY($2::uuid[])',
    [email, [first.actorId, second.actorId]],
  );
  const a = await fixture.login(first, email),
    b = await fixture.login(second, email);
  expect(a.view.principal.tenantId).toBe(first.tenantId);
  expect(b.view.principal.tenantId).toBe(second.tenantId);
  expect(a.cookie).not.toBe(b.cookie);
});
it('derives all local roles from stored membership rather than browser claims', async () => {
  const roles = ['manager', 'supervisor', 'tenant_admin'] as const;
  const subjects = await fixture.roleSubjects(roles);
  expect(subjects.map((s) => s.view.principal.role)).toEqual(roles);
  expect(subjects.map((s) => s.view.principal.hasOwnerGrant)).toEqual([false, false, true]);
});
it('keeps unknown login and wrong password errors indistinguishable without credential disclosure', async () => {
  const s = await fixture.http.access.seed();
  const a = await fixture.bootstrap(),
    b = await fixture.bootstrap();
  const bad = await fixture.authPost(
    'local',
    'login',
    { tenantId: s.tenantId, email: s.actorId + '@example.invalid', password: 'wrong' },
    a,
  );
  const unknown = await fixture.authPost(
    'local',
    'login',
    { tenantId: s.tenantId, email: 'unknown-' + s.actorId + '@example.invalid', password: 'wrong' },
    b,
  );
  expect(bad.status).toBe(401);
  expect(unknown.status).toBe(401);
  const first = MessageBoxApiError.parse(await bad.json()).error;
  const second = MessageBoxApiError.parse(await unknown.json()).error;
  expect([first.code, first.message]).toEqual([second.code, second.message]);
  expect(bad.headers.getSetCookie()).toEqual([]);
  expect(unknown.headers.getSetCookie()).toEqual([]);
});
it('sets secure bounded cookies while storing only digests and an exact twelve-hour expiry', async () => {
  const s = await fixture.member();
  expect(s.response.headers.getSetCookie()[0]).toContain('; HttpOnly; SameSite=Lax; Secure');
  expect(s.response.headers.getSetCookie()[0]).toContain('Path=/api/v1;');
  const digest = createHash('sha256').update(s.cookie.slice('mb_session='.length)).digest();
  const row = await fixture.http.access.database.admin.query<{ digest: boolean; ttl: number }>(
    'SELECT token_hash=$1::bytea AS digest,extract(epoch FROM expires_at-created_at)::int AS ttl FROM identity.local_auth_sessions WHERE id=$2',
    [digest, s.view.principal.sessionId],
  );
  expect(row.rows).toEqual([{ digest: true, ttl: 43200 }]);
});
it('fails closed at actual HTTP lookup timeout without returning protected projection', async () => {
  const s = await fixture.member();
  const admin = fixture.http.access.database.admin;
  await admin.query('BEGIN');
  await admin.query('LOCK TABLE identity.local_auth_sessions IN ACCESS EXCLUSIVE MODE');
  let response: Response;
  try {
    response = await fixture.resource(s, false, false);
  } finally {
    await admin.query('ROLLBACK');
  }
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain(s.scenario.actorId);
  expect(response.headers.getSetCookie()).toEqual([]);
});
it('does not reset the shared local-platform retry bucket after a successful login', async () => {
  const s = await fixture.http.access.seed();
  const a = await fixture.bootstrap();
  expect(await fixture.failedLogins(s, a, 7)).toEqual(Array(7).fill(401));
  const success = await fixture.authPost(
    'local',
    'login',
    {
      tenantId: s.tenantId,
      email: s.actorId + '@example.invalid',
      password: 'synthetic-access-password',
    },
    a,
  );
  expect(success.status).toBe(200);
  const b = await fixture.bootstrap();
  expect(await fixture.failedLogins(s, b, 7)).toEqual(Array(7).fill(401));
  const p = await fixture.bootstrap('platform');
  const limited = await fixture.authPost(
    'platform',
    'login',
    { email: (s.actorId + '@example.invalid').toUpperCase(), password: 'wrong' },
    p,
  );
  expect(limited.status).toBe(429);
  expect(limited.headers.getSetCookie()).toEqual([]);
}, 15000);
it('honors the canonical platform fence before admitting a persisted revoked grant', async () => {
  const p = await fixture.platform();
  const b = await fixture.bootstrap('platform');
  const blocker = await fixture.lockPrincipal(p.id);
  const response = fixture.authPost(
    'platform',
    'login',
    { email: p.email, password: p.password },
    b,
  );
  try {
    await fixture.waitPrincipal(blocker);
  } finally {
    await fixture.http.access.database.admin.query('COMMIT');
  }
  const denied = await response;
  expect(denied.status).toBe(403);
  expect(denied.headers.getSetCookie()).toEqual([]);
  const rows = await fixture.http.access.database.admin.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM identity.platform_auth_sessions WHERE principal_id=$1',
    [p.id],
  );
  expect(rows.rows).toEqual([{ n: 0 }]);
});
it('rejects extra role tenant and platform claims before creating a session', async () => {
  const s = await fixture.http.access.seed();
  const b = await fixture.bootstrap();
  const before = await fixture.persisted(s);
  const response = await fixture.authPost(
    'local',
    'login',
    {
      tenantId: s.tenantId,
      email: s.actorId + '@example.invalid',
      password: 'synthetic-access-password',
      role: 'platform_admin',
      org: randomUUID(),
      platform: true,
    },
    b,
  );
  expect(response.status).toBe(400);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(await fixture.persisted(s)).toEqual(before);
});
it('rejects invalid logout without clearing cookies or revoking the session', async () => {
  const first = await fixture.member(),
    other = await fixture.member();
  const endpoint = fixture.http.origin + '/api/v1/auth/logout';
  const base = { 'content-type': 'application/json', cookie: first.cookie };
  const responses = await Promise.all([
    fetch(endpoint, {
      method: 'POST',
      body: '{}',
      headers: { ...base, origin: acceptanceOrigin, 'x-csrf-token': other.csrf },
    }),
    fetch(endpoint, { method: 'POST', body: '{}', headers: { ...base, origin: acceptanceOrigin } }),
    fetch(endpoint, {
      method: 'POST',
      body: '{}',
      headers: { ...base, origin: 'https://other.invalid', 'x-csrf-token': first.csrf },
    }),
    fetch(endpoint, {
      method: 'POST',
      body: '{}',
      headers: { ...base, 'x-csrf-token': first.csrf },
    }),
  ]);
  expect(responses.map((r) => r.status)).toEqual([403, 403, 403, 403]);
  expect(responses.map((response) => response.headers.getSetCookie())).toEqual([[], [], [], []]);
  const restored = await fetch(fixture.http.origin + '/api/v1/auth/session', {
    headers: { cookie: first.cookie },
  });
  expect(restored.status).toBe(200);
  expect(MessageBoxLocalSessionResponse.parse(await restored.json())).toMatchObject({
    state: 'authenticated',
  });
});

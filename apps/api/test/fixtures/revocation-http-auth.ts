import type { RevocationHttpFixture } from './revocation-http.js';
import { z } from 'zod';
import { expect } from 'vitest';
import {
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxApiError,
  MessageBoxMembershipResponse,
  MessageBoxCurrentRevocationResponse,
  MessageBoxRevocationResponse,
} from '@app/contracts';
import type { AccessFixture, AccessScenario } from './access.js';

export const revocationOrigin = 'https://revocations.example.invalid';
export type RevocationHttpScenario = AccessScenario & Readonly<{ csrf: string }>;
export const accountSchema = z.object({
  name: z.string(),
  configVersion: z.string(),
  authRevision: z.string(),
  membershipRevision: z.string(),
  credentialRevision: z.string(),
  role: z.string(),
  userEnabled: z.boolean(),
  membershipEnabled: z.boolean(),
  hasOwnerGrant: z.boolean(),
  credentialFingerprint: z.string(),
  intents: z.number(),
  audits: z.number(),
});
export type RevocationAccount = z.infer<typeof accountSchema>;
export function revocationHeaders(scenario: RevocationHttpScenario): Record<string, string> {
  return {
    cookie: scenario.cookie,
    origin: revocationOrigin,
    'x-csrf-token': scenario.csrf,
    'content-type': 'application/json',
  };
}
function cookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const selected = values[0]?.split(';')[0];
  if (!selected || values.length !== 1) throw new Error('Missing unique synthetic cookie');
  return selected;
}
export async function loginRequest(
  base: string,
  scenario: AccessScenario,
  userId = scenario.actorId,
): Promise<Response> {
  const bootstrap = await fetch(base + '/api/v1/auth/bootstrap', {
    headers: { origin: revocationOrigin },
  });
  const body = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
  return fetch(base + '/api/v1/auth/login', {
    method: 'POST',
    headers: {
      cookie: cookie(bootstrap, 'mb_auth_bootstrap'),
      origin: revocationOrigin,
      'x-csrf-token': body.csrfToken,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      tenantId: scenario.tenantId,
      email: userId + '@example.invalid',
      password: 'synthetic-access-password',
    }),
  });
}
export async function login(
  base: string,
  scenario: AccessScenario,
  userId = scenario.actorId,
): Promise<RevocationHttpScenario> {
  const response = await loginRequest(base, scenario, userId);
  if (response.status !== 200) throw new Error('Synthetic login status ' + String(response.status));
  const body = MessageBoxLocalSessionResponse.parse(await response.json());
  if (
    body.state !== 'authenticated' ||
    body.principal.userId !== userId ||
    body.principal.tenantId !== scenario.tenantId
  )
    throw new Error('Synthetic login binding mismatch');
  return {
    ...scenario,
    actorId: userId,
    membershipId: body.principal.membershipId,
    sessionId: body.principal.sessionId,
    cookie: cookie(response, 'mb_session'),
    csrf: body.csrfToken,
  };
}
export async function account(
  access: AccessFixture,
  scenario: RevocationHttpScenario,
  userId = scenario.actorId,
): Promise<RevocationAccount> {
  const result = await access.database.admin.query(
    `SELECT u.name,m.config_version::text AS "configVersion",m.auth_revision::text AS "authRevision",m.membership_revision::text AS "membershipRevision",p.credential_revision::text AS "credentialRevision",m.role,u.enabled AS "userEnabled",m.enabled AS "membershipEnabled",m.has_owner_grant AS "hasOwnerGrant",md5(p.encoded_hash) AS "credentialFingerprint",(SELECT count(*)::int FROM identity.change_intents i WHERE i.tenant_id=m.tenant_id AND i.user_id=m.user_id) AS intents,(SELECT count(*)::int FROM audit.events a WHERE a.tenant_id=m.tenant_id AND a.entity_id=m.user_id AND a.action='admin.change') AS audits FROM identity.memberships m JOIN identity.users u ON u.tenant_id=m.tenant_id AND u.id=m.user_id JOIN identity.password_credentials p ON p.tenant_id=m.tenant_id AND p.user_id=m.user_id WHERE m.tenant_id=$1 AND m.user_id=$2`,
    [scenario.tenantId, userId],
  );
  return accountSchema.parse(result.rows[0]);
}
export async function loginRaceOutcome(
  base: string,
  response: Response,
  sessionId: string,
): Promise<Readonly<{ observed: string; sessionId: string }>> {
  if (response.status === 200) {
    const body = MessageBoxLocalSessionResponse.parse(await response.json());
    if (body.state !== 'authenticated' || body.principal.sessionId !== sessionId)
      throw new Error('Activation-first session binding mismatch');
    const current = await fetch(base + '/api/v1/revocations/current', {
      headers: { cookie: cookie(response, 'mb_session') },
    });
    if (current.status !== 401) throw new Error('Pre-revoke session remained usable');
    await current.body?.cancel();
    return { observed: 'restored-before-revoke-then-denied', sessionId };
  }
  const error = MessageBoxApiError.parse(await response.json());
  if (response.status !== 401 || error.error.code !== 'SESSION_UNAVAILABLE')
    throw new Error('Unexpected activation-first restore outcome');
  return { observed: 'restore-denied-after-revoke', sessionId };
}
export async function activationFirst(
  fixture: RevocationHttpFixture,
  scenario: RevocationHttpScenario,
): Promise<Readonly<{ login: Response; revocation: Response; sessionId: string; blocked: false }>> {
  await fixture.arm('login-issued', scenario);
  const entered = fixture.marker('login-issued');
  const pendingLogin = fixture.loginRequest(scenario);
  let pendingRevoke: Promise<Response> | undefined;
  let released = false;
  try {
    const issued = await entered;
    const waiting = fixture.marker('revoke-lock-blocked', 1000);
    pendingRevoke = fixture.post(scenario, {
      userId: scenario.actorId,
      expectedConfigVersion: '1',
    });
    const blocked = await waiting;
    if (blocked.acquired !== false) throw new Error('No actual denied revoke lock observed');
    await fixture.release();
    released = true;
    const [login, revocation] = await Promise.all([pendingLogin, pendingRevoke]);
    return {
      login,
      revocation,
      sessionId: z.uuid().parse(issued.sessionId),
      blocked: blocked.acquired,
    };
  } finally {
    if (!released) await fixture.release();
    await Promise.allSettled([pendingLogin, ...(pendingRevoke ? [pendingRevoke] : [])]);
  }
}
export async function revocationFirst(
  fixture: RevocationHttpFixture,
  scenario: RevocationHttpScenario,
): Promise<Readonly<{ login: Response; revocation: Response; sessionsBefore: number }>> {
  const sessionsBefore = await fixture.sessionCount(scenario);
  await fixture.arm('login-prepared', scenario);
  const entered = fixture.marker('login-prepared');
  const pendingLogin = fixture.loginRequest(scenario);
  let released = false;
  try {
    await entered;
    const revocation = await fixture.post(scenario, {
      userId: scenario.actorId,
      expectedConfigVersion: '1',
    });
    await fixture.release();
    released = true;
    return { login: await pendingLogin, revocation, sessionsBefore };
  } finally {
    if (!released) await fixture.release();
    await Promise.allSettled([pendingLogin]);
  }
}
export async function roleScenario(
  fixture: RevocationHttpFixture,
  role: 'manager' | 'supervisor',
): Promise<RevocationHttpScenario> {
  const scenario = await fixture.seed({ role: 'manager', actorOwner: false });
  if (role === 'manager') return scenario;
  await fixture.access.database.admin.query(
    "UPDATE identity.memberships SET role='supervisor',membership_revision=membership_revision+1 WHERE tenant_id=$1 AND user_id=$2",
    [scenario.tenantId, scenario.actorId],
  );
  return fixture.login(scenario);
}

export async function committed(
  response: Response,
  userId: string,
  configVersion = '2',
): Promise<void> {
  expect(response.status).toBe(200);
  expect(MessageBoxRevocationResponse.parse(await response.json())).toEqual({
    state: 'revoked',
    userId,
    configVersion,
  });
}
export async function denied(
  response: Response,
  status: number,
  code: string,
): Promise<Readonly<{ code: string; message: string }>> {
  expect(response.status).toBe(status);
  const parsed = MessageBoxApiError.parse(await response.json());
  expect(parsed.error.code).toBe(code);
  return { code: parsed.error.code, message: parsed.error.message };
}
export function bumped(before: RevocationAccount, after: RevocationAccount): void {
  expect(after).toEqual({
    ...before,
    configVersion: (BigInt(before.configVersion) + 1n).toString(),
    authRevision: (BigInt(before.authRevision) + 1n).toString(),
    intents: before.intents + 1,
    audits: before.audits + 1,
  });
}

export async function membershipControl(
  fixture: RevocationHttpFixture,
  scenario: RevocationHttpScenario,
): Promise<void> {
  const before = await fixture.state(scenario);
  const response = await fixture.rename(scenario, before.configVersion);
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([]);
  expect(MessageBoxMembershipResponse.parse(await response.json())).toEqual({
    id: scenario.actorId,
    email: scenario.actorId + '@example.invalid',
    name: 'Revocation branch control',
    role: before.role,
    enabled: true,
    hasOwnerGrant: before.hasOwnerGrant,
    configVersion: '2',
  });
  expect(await fixture.state(scenario)).toEqual({
    ...before,
    name: 'Revocation branch control',
    configVersion: '2',
    intents: before.intents + 1,
    audits: before.audits + 1,
  });
  const current = await fixture.get(scenario);
  expect(current.status).toBe(200);
  expect(MessageBoxCurrentRevocationResponse.parse(await current.json())).toEqual({
    userId: scenario.actorId,
    configVersion: '2',
  });
}

export async function selfBaseline(
  fixture: RevocationHttpFixture,
  scenario: RevocationHttpScenario,
  role: 'tenant_admin' | 'manager',
): Promise<RevocationAccount> {
  if (role === 'tenant_admin') await membershipControl(fixture, scenario);
  return fixture.state(scenario);
}

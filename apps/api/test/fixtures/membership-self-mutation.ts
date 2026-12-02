import { createHash, randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import { parseLocalCredential } from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import {
  openMembershipHttpFixture,
  type MembershipHttpFixture,
  type MembershipHttpScenario,
} from './membership-http.js';

const publicOrigin = 'https://memberships.example.invalid';
function uniqueCookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique authentication cookie');
  return value;
}
export async function loginMember(
  fixture: MembershipHttpFixture,
  scenario: MembershipHttpScenario,
  input: Readonly<{ userId: string; password: string; email?: string }>,
): Promise<Response> {
  const response = await fetch(fixture.origin + '/api/v1/auth/bootstrap');
  const bootstrap = MessageBoxLocalBootstrapResponse.parse(await response.json());
  return fetch(fixture.origin + '/api/v1/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: publicOrigin,
      cookie: uniqueCookie(response, 'mb_auth_bootstrap'),
      'x-csrf-token': bootstrap.csrfToken,
    },
    body: JSON.stringify({
      tenantId: scenario.tenantId,
      email: input.email ?? input.userId + '@example.invalid',
      password: input.password,
    }),
  });
}
export async function otherOwner(
  fixture: MembershipHttpFixture,
  s: MembershipHttpScenario,
): Promise<MembershipHttpScenario> {
  await fixture.access.database.admin.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
    [randomUUID(), s.tenantId, s.targetId],
  );
  return loggedInMember(fixture, s, {
    userId: s.targetId,
    password: 'synthetic-access-password',
  });
}
export async function loggedInMember(
  fixture: MembershipHttpFixture,
  s: MembershipHttpScenario,
  input: Readonly<{ userId: string; password: string; email?: string }>,
): Promise<MembershipHttpScenario> {
  const response = await loginMember(fixture, s, input);
  if (response.status !== 200) throw new Error('Actual membership login failed');
  const session = MessageBoxLocalSessionResponse.parse(await response.json());
  if (
    session.state !== 'authenticated' ||
    session.principal.userId !== input.userId ||
    session.principal.tenantId !== s.tenantId
  )
    throw new Error('Wrong authenticated principal');
  return {
    ...s,
    actorId: input.userId,
    targetId: s.actorId,
    membershipId: session.principal.membershipId,
    sessionId: session.principal.sessionId,
    cookie: uniqueCookie(response, 'mb_session'),
    csrf: session.csrfToken,
  };
}

export function updateSelf(
  fixture: MembershipHttpFixture,
  s: MembershipHttpScenario,
  input: Record<string, unknown> = {},
  headers: Record<string, string> = fixture.headers(s),
): Promise<Response> {
  return fetch(fixture.endpoint + '/' + s.actorId, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ expectedConfigVersion: '1', ...input }),
  });
}
export function restoreSelf(
  fixture: MembershipHttpFixture,
  s: MembershipHttpScenario,
): Promise<Response> {
  return fetch(fixture.origin + '/api/v1/auth/session', { headers: fixture.headers(s) });
}
export async function persistedSelf(
  fixture: MembershipHttpFixture,
  s: MembershipHttpScenario,
): Promise<
  | Readonly<{
      name: string;
      enabled: boolean;
      role: string;
      config: string;
      credential: string;
      auth: string;
      membership: string;
      revoked: boolean;
      sessionVersion: string;
      intents: number;
      audit: number;
    }>
  | undefined
> {
  const digest = parseLocalCredential(s.cookie.slice('mb_session='.length)).credentialHash;
  const result = await fixture.access.database.admin.query<{
    name: string;
    enabled: boolean;
    role: string;
    config: string;
    credential: string;
    auth: string;
    membership: string;
    revoked: boolean;
    sessionVersion: string;
    intents: number;
    audit: number;
  }>(
    'SELECT u.name,u.enabled,m.role,m.config_version::text AS config,c.credential_revision::text AS credential,m.auth_revision::text AS auth,m.membership_revision::text AS membership,s.revoked_at IS NOT NULL AS revoked,s.row_version::text AS "sessionVersion",(SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1 AND user_id=$2) AS intents,(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND entity_id=$2) AS audit FROM identity.users u JOIN identity.memberships m ON m.tenant_id=u.tenant_id AND m.user_id=u.id JOIN identity.password_credentials c ON c.tenant_id=u.tenant_id AND c.user_id=u.id JOIN identity.local_auth_sessions s ON s.tenant_id=u.tenant_id AND s.user_id=u.id AND s.token_hash=$3 WHERE u.tenant_id=$1 AND u.id=$2',
    [s.tenantId, s.actorId, Buffer.from(digest, 'hex')],
  );
  return result.rows[0];
}
async function tree(path: string, files: string[]): Promise<void> {
  for (const item of await readdir(path, { withFileTypes: true })) {
    const name = path + '/' + item.name;
    if (item.isDirectory()) await tree(name, files);
    else if (item.isFile()) files.push(name);
  }
}
export async function compiledSelfClosure(): Promise<Record<string, string>> {
  const files = [
    'Makefile',
    'compose.yaml',
    'vitest.config.ts',
    'pnpm-lock.yaml',
    'apps/api/vitest.config.ts',
    'apps/api/package.json',
    'apps/api/test/integration/membership-self-mutation.spec.ts',
    'apps/api/test/integration/membership-self-mutation-fault.spec.ts',
  ];
  for (const path of [
    'apps/api/src',
    'apps/api/dist',
    'packages/contracts/src',
    'packages/contracts/dist',
    'apps/api/test/fixtures',
    'apps/api/drizzle',
  ])
    await tree(path, files);
  const hashes: Record<string, string> = {};
  for (const file of files.sort())
    hashes[file] = createHash('sha256')
      .update(await readFile(file))
      .digest('hex');
  return hashes;
}
export { openMembershipHttpFixture };
export type { MembershipHttpFixture, MembershipHttpScenario };

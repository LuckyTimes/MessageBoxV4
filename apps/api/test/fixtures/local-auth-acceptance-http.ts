import { randomUUID, createHash } from 'node:crypto';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import {
  openMembershipHttpFixture,
  compiledSelfClosure,
  type MembershipHttpFixture,
} from './membership-self-mutation.js';
import type { AccessScenario } from './access.js';
import type { MembershipRole } from '../../src/modules/identity/domain/memberships.js';
import type { AuthenticatedLocalSession } from '../../src/modules/identity/application/local-auth.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { platformSessionWriteLocks } from '#platform/database/platform-control.adapter';

export { compiledSelfClosure };
export const acceptanceOrigin = 'https://memberships.example.invalid';
export interface AuthSubject {
  readonly scenario: AccessScenario;
  readonly cookie: string;
  readonly csrf: string;
}
export interface LoggedSubject extends AuthSubject {
  readonly response: Response;
  readonly view: AuthenticatedLocalSession;
}
export interface BootstrapSubject {
  readonly cookie: string;
  readonly csrf: string;
}
function uniqueCookie(response: Response, name: string): string {
  const entries = response.headers.getSetCookie().filter((v) => v.startsWith(name + '='));
  const value = entries[0]?.split(';')[0];
  if (!value || entries.length !== 1) throw new Error('Missing unique fixture cookie');
  return value;
}
export class LocalAuthSecurityHttp {
  private readonly bootstraps = new Set<string>();
  private readonly principals: string[] = [];
  constructor(readonly http: MembershipHttpFixture) {}
  authPath(lane = 'local'): string {
    return lane === 'platform' ? '/api/v1/platform/auth/' : '/api/v1/auth/';
  }
  async bootstrap(lane = 'local'): Promise<BootstrapSubject> {
    const response = await fetch(this.http.origin + this.authPath(lane) + 'bootstrap');
    if (response.status !== 200) throw new Error('Actual root bootstrap failed');
    const view = MessageBoxLocalBootstrapResponse.parse(await response.json());
    const name = lane === 'platform' ? 'mb_platform_bootstrap' : 'mb_auth_bootstrap';
    const cookie = uniqueCookie(response, name);
    this.bootstraps.add(
      createHash('sha256')
        .update(cookie.slice(name.length + 1))
        .digest('hex'),
    );
    return { cookie, csrf: view.csrfToken };
  }
  authPost(lane: string, path: string, body: unknown, b: BootstrapSubject): Promise<Response> {
    return fetch(this.http.origin + this.authPath(lane) + path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: acceptanceOrigin,
        cookie: b.cookie,
        'x-csrf-token': b.csrf,
      },
      body: JSON.stringify(body),
    });
  }
  async login(
    scenario: AccessScenario,
    email = scenario.actorId + '@example.invalid',
  ): Promise<LoggedSubject> {
    const b = await this.bootstrap();
    const response = await this.authPost(
      'local',
      'login',
      { tenantId: scenario.tenantId, email, password: 'synthetic-access-password' },
      b,
    );
    if (response.status !== 200)
      throw new Error('Actual root login failed: ' + String(response.status));
    const view = MessageBoxLocalSessionResponse.parse(await response.clone().json());
    if (view.state !== 'authenticated') throw new Error('Missing authenticated principal');
    return {
      scenario,
      cookie: uniqueCookie(response, 'mb_session'),
      csrf: view.csrfToken,
      response,
      view,
    };
  }
  async member(role: MembershipRole = 'tenant_admin'): Promise<LoggedSubject> {
    const scenario = await this.http.access.seed({
      role: role === 'supervisor' ? 'manager' : role,
      actorOwner: role === 'tenant_admin',
    });
    if (role === 'supervisor')
      await this.http.access.database.admin.query(
        "UPDATE identity.memberships SET role='supervisor' WHERE id=$1",
        [scenario.membershipId],
      );
    return this.login(scenario);
  }
  async subject(state: 'anonymous' | 'enabled' | 'disabled'): Promise<AuthSubject> {
    if (state === 'anonymous') {
      const scenario = await this.http.access.seed();
      return { scenario, ...(await this.bootstrap()) };
    }
    const logged = await this.member();
    if (state === 'disabled') {
      const response = await fetch(this.http.endpoint + '/' + logged.scenario.actorId, {
        method: 'PATCH',
        headers: this.http.headers(logged),
        body: JSON.stringify({ expectedConfigVersion: '1', enabled: false }),
      });
      if (response.status !== 200) throw new Error('Actual own disable failed');
    }
    return logged;
  }
  resource(s: AuthSubject, write: boolean, bearer: boolean): Promise<Response> {
    const headers = this.http.headers(s);
    return fetch(this.http.endpoint + (write ? '/' + s.scenario.actorId : ''), {
      method: write ? 'PATCH' : 'GET',
      headers: { ...headers, ...(bearer ? { authorization: 'Bearer unsupported-purpose' } : {}) },
      ...(write
        ? { body: JSON.stringify({ expectedConfigVersion: '1', name: 'Forbidden change' }) }
        : {}),
    });
  }
  async platform(): Promise<Readonly<{ id: string; email: string; password: string }>> {
    const id = randomUUID(),
      password = 'synthetic-platform-auth-acceptance';
    const encoded = await new PasswordCodecAdapter().hash(password);
    this.principals.push(id);
    const admin = this.http.access.database.admin;
    await admin.query(
      "INSERT INTO identity.platform_principals(id,email,name,enabled,credential_revision,auth_revision) VALUES($1,$2,'Synthetic P0 operator',true,1,1)",
      [id, id + '@example.invalid'],
    );
    await admin.query(
      'INSERT INTO identity.platform_credentials(principal_id,encoded_hash) VALUES($1,$2)',
      [id, encoded],
    );
    await admin.query(
      "INSERT INTO identity.platform_grants(principal_id,role,enabled,grant_revision) VALUES($1,'platform_admin',true,1)",
      [id],
    );
    return { id, email: id + '@example.invalid', password };
  }
  async lockPrincipal(id: string): Promise<number> {
    const admin = this.http.access.database.admin;
    const key = platformSessionWriteLocks(id)[0];
    if (!key) throw new Error('Missing canonical platform lock');
    await admin.query('BEGIN');
    await admin.query('SELECT pg_advisory_xact_lock($1,$2)', [key.first, key.second]);
    const row = await admin.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    const pid = row.rows[0]?.pid;
    if (!pid) throw new Error('Missing P0 holder');
    await admin.query(
      'UPDATE identity.platform_grants SET enabled=false,grant_revision=grant_revision+1 WHERE principal_id=$1',
      [id],
    );
    return pid;
  }
  async waitPrincipal(blocker: number): Promise<void> {
    let prior: string | undefined;
    for (let n = 0; n < 80; n += 1) {
      await this.http.access.database.admin.query('SELECT pg_stat_clear_snapshot()');
      const r = await this.http.access.database.admin.query<{ at: string }>(
        "SELECT query_start::text AS at FROM pg_stat_activity WHERE datname=current_database() AND usename='mb4_runtime' AND pid<>$1 AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
        [blocker],
      );
      const at = r.rows[0]?.at;
      if (at && prior && at !== prior) return;
      if (at) prior = at;
      await this.http.access.database.admin.query('SELECT pg_sleep(0.005)');
    }
    throw new Error('Canonical platform waiter was not observed');
  }
  async failedLogins(
    s: AccessScenario,
    b: BootstrapSubject,
    n: number,
  ): Promise<readonly number[]> {
    const codes: number[] = [];
    for (let i = 0; i < n; i += 1)
      codes.push(
        (
          await this.authPost(
            'local',
            'login',
            { tenantId: s.tenantId, email: s.actorId + '@example.invalid', password: 'wrong' },
            b,
          )
        ).status,
      );
    return codes;
  }
  async roleSubjects(roles: readonly MembershipRole[]): Promise<readonly LoggedSubject[]> {
    const subjects: LoggedSubject[] = [];
    for (const role of roles) subjects.push(await this.member(role));
    return subjects;
  }
  async persisted(s: AccessScenario): Promise<Readonly<Record<string, unknown>>> {
    const result = await this.http.access.database.admin.query<Record<string, unknown>>(
      'SELECT u.name,u.enabled,m.config_version::text AS config,m.auth_revision::text AS auth,m.membership_revision::text AS membership,(SELECT count(*)::int FROM identity.local_auth_sessions x WHERE x.tenant_id=u.tenant_id) AS sessions,(SELECT count(*)::int FROM identity.change_intents x WHERE x.tenant_id=u.tenant_id) AS intents,(SELECT count(*)::int FROM audit.events x WHERE x.tenant_id=u.tenant_id) AS audit FROM identity.users u JOIN identity.memberships m ON m.tenant_id=u.tenant_id AND m.user_id=u.id WHERE u.id=$1 AND u.tenant_id=$2',
      [s.actorId, s.tenantId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing synthetic persisted state');
    return row;
  }
  async close(): Promise<void> {
    const admin = this.http.access.database.admin;
    await admin.query('ROLLBACK');
    await admin.query(
      'DELETE FROM identity.local_auth_bootstraps WHERE token_hash=ANY($1::bytea[])',
      [[...this.bootstraps].map((v) => Buffer.from(v, 'hex'))],
    );
    for (const table of [
      'platform_auth_sessions',
      'platform_grants',
      'platform_credentials',
      'platform_principals',
    ]) {
      await admin.query(
        'DELETE FROM identity.' +
          table +
          ' WHERE ' +
          (table === 'platform_principals' ? 'id' : 'principal_id') +
          '=ANY($1::uuid[])',
        [this.principals],
      );
    }
    await this.http.close();
  }
}
export async function openLocalAuthSecurityHttp(): Promise<LocalAuthSecurityHttp> {
  return new LocalAuthSecurityHttp(await openMembershipHttpFixture());
}

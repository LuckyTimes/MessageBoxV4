import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { openAccessFixture, type AccessFixture } from './access.js';
import {
  account,
  login,
  loginRequest,
  loginRaceOutcome,
  revocationHeaders,
  revocationOrigin,
  type RevocationHttpScenario,
  type RevocationAccount,
} from './revocation-http-auth.js';

export type { RevocationHttpScenario, RevocationAccount } from './revocation-http-auth.js';
export type RevocationMode =
  'poststate-sql' | 'audit-sql' | 'final-csrf' | 'final-expiry' | 'login-prepared' | 'login-issued';
const markSchema = z.object({
  type: z.string(),
  url: z.string().optional(),
  pid: z.number().optional(),
  userId: z.uuid().optional(),
  sessionId: z.uuid().optional(),
  acquired: z.boolean().optional(),
});
type Marker = z.infer<typeof markSchema>;
function marker(child: ChildProcess, type: string, timeout = 10000): Promise<Marker> {
  return new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      child.off('message', listener);
      child.off('exit', exited);
    };
    const listener = (value: unknown) => {
      const parsed = markSchema.safeParse(value);
      if (parsed.success && parsed.data.type === type) {
        done();
        resolve(parsed.data);
      }
    };
    const exited = () => {
      done();
      reject(new Error('Revocation child exited before ' + type));
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error('Revocation marker deadline: ' + type));
    }, timeout);
    child.on('message', listener);
    child.once('exit', exited);
  });
}
function start(access: AccessFixture, key: string): ChildProcess {
  return spawn(
    process.execPath,
    [new URL('./revocation-http-child.mjs', import.meta.url).pathname],
    {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        DATABASE_URL: access.database.runtimeUrl,
        LOCAL_AUTH_PUBLIC_ORIGIN: revocationOrigin,
        LOCAL_AUTH_RATE_KEY: key,
      },
    },
  );
}
async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
  try {
    await exited;
  } finally {
    clearTimeout(timer);
  }
}
export class RevocationHttpFixture {
  readonly events: object[] = [];
  private child: ChildProcess;
  private base = '';
  private readonly key = randomBytes(32).toString('base64url');
  constructor(readonly access: AccessFixture) {
    this.child = start(access, this.key);
    this.observe();
  }
  private observe(): void {
    this.child.on('message', (input: unknown) => {
      const parsed = markSchema.safeParse(input);
      if (parsed.success) this.events.push(parsed.data);
    });
  }
  async ready(): Promise<void> {
    const message = await marker(this.child, 'ready');
    if (!message.url) throw new Error('Missing actual AppModule listener');
    this.base = message.url;
    this.events.push({ type: 'child-start', pid: this.child.pid });
  }
  async seed(options: Parameters<AccessFixture['seed']>[0] = {}): Promise<RevocationHttpScenario> {
    return login(this.base, await this.access.seed(options));
  }
  login(
    scenario: RevocationHttpScenario,
    userId = scenario.actorId,
  ): Promise<RevocationHttpScenario> {
    return login(this.base, scenario, userId);
  }
  loginRequest(scenario: RevocationHttpScenario): Promise<Response> {
    return loginRequest(this.base, scenario);
  }
  async loginOutcome(
    response: Response,
    sessionId: string,
  ): Promise<Readonly<{ observed: string; sessionId: string }>> {
    const outcome = await loginRaceOutcome(this.base, response, sessionId);
    this.events.push({ type: 'login-http-outcome', ...outcome });
    return outcome;
  }
  state(scenario: RevocationHttpScenario, userId = scenario.actorId): Promise<RevocationAccount> {
    return account(this.access, scenario, userId);
  }
  get(scenario: RevocationHttpScenario, query = ''): Promise<Response> {
    return fetch(this.base + '/api/v1/revocations/current' + query, {
      headers: revocationHeaders(scenario),
    });
  }
  directory(scenario: RevocationHttpScenario): Promise<Response> {
    return fetch(this.base + '/api/v1/memberships', { headers: revocationHeaders(scenario) });
  }
  post(
    scenario: RevocationHttpScenario,
    body: unknown,
    overrides: Readonly<Record<string, string | undefined>> = {},
  ): Promise<Response> {
    const headers = new Headers(revocationHeaders(scenario));
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) headers.delete(key);
      else headers.set(key, value);
    }
    return fetch(this.base + '/api/v1/revocations', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }
  rename(scenario: RevocationHttpScenario, expectedConfigVersion: string): Promise<Response> {
    return fetch(this.base + '/api/v1/memberships/' + scenario.actorId, {
      method: 'PATCH',
      headers: revocationHeaders(scenario),
      body: JSON.stringify({ expectedConfigVersion, name: 'Revocation branch control' }),
    });
  }
  async arm(mode: RevocationMode, scenario: RevocationHttpScenario): Promise<void> {
    const ready = this.marker('armed');
    this.child.send({
      type: 'arm',
      mode,
      tenantId: scenario.tenantId,
      userId: scenario.actorId,
      sessionId: scenario.sessionId,
    });
    await ready;
  }
  marker(type: string, timeout?: number): Promise<Marker> {
    return marker(this.child, type, timeout);
  }
  async release(): Promise<void> {
    const released = this.marker('released');
    this.child.send({ type: 'release' });
    await released;
  }
  async restart(): Promise<void> {
    await this.stopCurrent();
    this.child = start(this.access, this.key);
    this.observe();
    await this.ready();
  }
  private async stopCurrent(): Promise<void> {
    await stop(this.child);
    this.events.push({
      type: 'child-stop',
      pid: this.child.pid,
      stopped: this.child.exitCode !== null || this.child.signalCode !== null,
    });
  }
  async expireSoon(scenario: RevocationHttpScenario): Promise<string> {
    const result = await this.access.database.admin.query(
      "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '3 seconds' WHERE tenant_id=$1 AND id=$2 RETURNING expires_at::text AS expiry",
      [scenario.tenantId, scenario.sessionId],
    );
    return z.object({ expiry: z.string() }).parse(result.rows[0]).expiry;
  }
  async waitForExpiry(expiry: string): Promise<void> {
    for (let attempt = 0; attempt < 450; attempt += 1) {
      const result = await this.access.database.admin.query<{ expired: boolean }>(
        'SELECT clock_timestamp()>$1::timestamptz AS expired',
        [expiry],
      );
      if (result.rows[0]?.expired === true) return;
      await this.access.database.admin.query('SELECT pg_sleep(0.01)');
    }
    throw new Error('Actual database expiry was not reached');
  }
  async session(
    scenario: RevocationHttpScenario,
    sessionId = scenario.sessionId,
  ): Promise<
    Readonly<{ authRevision: string; rowVersion: string; revoked: boolean; expired: boolean }>
  > {
    const result = await this.access.database.admin.query(
      'SELECT auth_revision::text AS "authRevision",row_version::text AS "rowVersion",revoked_at IS NOT NULL AS revoked,clock_timestamp()>=expires_at AS expired FROM identity.local_auth_sessions WHERE tenant_id=$1 AND id=$2',
      [scenario.tenantId, sessionId],
    );
    return z
      .object({
        authRevision: z.string(),
        rowVersion: z.string(),
        revoked: z.boolean(),
        expired: z.boolean(),
      })
      .parse(result.rows[0]);
  }
  async sessionCount(scenario: RevocationHttpScenario): Promise<number> {
    const result = await this.access.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM identity.local_auth_sessions WHERE tenant_id=$1 AND user_id=$2',
      [scenario.tenantId, scenario.actorId],
    );
    return z.number().parse(result.rows[0]?.count);
  }
  async close(): Promise<void> {
    try {
      await this.stopCurrent();
    } finally {
      await this.access.close();
    }
  }
}
export async function openRevocationHttpFixture(): Promise<RevocationHttpFixture> {
  const access = await openAccessFixture();
  const fixture = new RevocationHttpFixture(access);
  try {
    await fixture.ready();
    return fixture;
  } catch (error) {
    await fixture.close();
    throw error;
  }
}

import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';

const publicOrigin = 'https://contacts.example.invalid';
async function freePort(): Promise<number> {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No fixture port');
  await new Promise<void>((resolve, reject) =>
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    }),
  );
  return address.port;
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
async function ready(child: ChildProcess, origin: string): Promise<void> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error('Compiled API exited');
    try {
      if ((await fetch(origin + '/api/health/ready')).status === 200) return;
    } catch {
      /* Await listener readiness. */
    }
    await delay(50);
  }
  throw new Error('Compiled API readiness timed out');
}
function cookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique cookie');
  return value;
}
export async function openContactsHttpFixture(): Promise<ContactsHttpFixture> {
  const access = await openAccessFixture();
  const port = await freePort();
  const origin = 'http://127.0.0.1:' + String(port);
  const child = spawn(process.execPath, [new URL('../../dist/main.js', import.meta.url).pathname], {
    stdio: 'ignore',
    env: {
      NODE_ENV: 'test',
      PORT: String(port),
      DATABASE_URL: access.database.runtimeUrl,
      LOCAL_AUTH_PUBLIC_ORIGIN: publicOrigin,
      LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
      LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
    },
  });
  try {
    await ready(child, origin);
  } catch (error) {
    await stop(child);
    await access.close();
    throw error;
  }
  const tenantIds: string[] = [];

  return {
    access,
    origin,
    endpoint: origin + '/api/v1/contacts',
    async seed(options: Parameters<typeof access.seed>[0] = {}) {
      const scenario = await access.seed(options);
      tenantIds.push(scenario.tenantId);
      return { ...scenario, ...(await login(origin, scenario)) };
    },
    headers(scenario: Readonly<{ cookie: string; csrf: string }>) {
      return {
        'content-type': 'application/json',
        origin: publicOrigin,
        cookie: scenario.cookie,
        'x-csrf-token': scenario.csrf,
      };
    },
    async close() {
      await stop(child);
      await removeContacts(access, tenantIds);
      await access.close();
    },
  };
}
export interface ContactsHttpFixture {
  readonly access: AccessFixture;
  readonly origin: string;
  readonly endpoint: string;
  seed(options?: Parameters<AccessFixture['seed']>[0]): Promise<ContactsHttpScenario>;
  headers(scenario: Readonly<{ cookie: string; csrf: string }>): Record<string, string>;
  close(): Promise<void>;
}
export type ContactsHttpScenario = AccessScenario & Readonly<{ csrf: string }>;

async function login(origin: string, scenario: AccessScenario) {
  const bootstrap = await fetch(origin + '/api/v1/auth/bootstrap');
  const anonymous = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
  const bootstrapCookie = cookie(bootstrap, 'mb_auth_bootstrap');
  const response = await fetch(origin + '/api/v1/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: publicOrigin,
      cookie: bootstrapCookie,
      'x-csrf-token': anonymous.csrfToken,
    },
    body: JSON.stringify({
      tenantId: scenario.tenantId,
      email: scenario.actorId + '@example.invalid',
      password: 'synthetic-access-password',
    }),
  });
  if (response.status !== 200)
    throw new Error('Synthetic login failed: ' + String(response.status));
  const session = MessageBoxLocalSessionResponse.parse(await response.json());
  if (session.state !== 'authenticated') throw new Error('Session not authenticated');
  return { cookie: cookie(response, 'mb_session'), csrf: session.csrfToken };
}

async function removeContacts(access: AccessFixture, tenantIds: readonly string[]): Promise<void> {
  await access.database.admin.query(
    'DELETE FROM messaging.conversations WHERE tenant_id=ANY($1::uuid[])',
    [tenantIds],
  );
  await access.database.admin.query(
    'DELETE FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])',
    [tenantIds],
  );
  await access.database.admin.query(
    'DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])',
    [tenantIds],
  );
}

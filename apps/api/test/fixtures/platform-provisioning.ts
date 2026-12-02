import { randomUUID, createHash } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import {
  createPlatformCredential,
  derivePlatformCsrf,
} from '../../src/modules/identity/infrastructure/platform-auth-adapter.js';

export interface PlatformScenario {
  readonly principalId: string;
  readonly credential: string;
  readonly csrf: string;
}
export interface ProvisioningHttpFixture {
  readonly database: DatabaseFixture;
  readonly deploymentId: string;
  readonly endpoint: string;
  seed(): Promise<PlatformScenario>;
  post(
    scenario: PlatformScenario,
    body: unknown,
    headers?: Record<string, string>,
  ): Promise<Response>;
  close(): Promise<void>;
}
const publicOrigin = 'https://provisioning.example.invalid';
const password = 'synthetic platform credential 024';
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
async function waitReady(child: ChildProcess, base: string): Promise<void> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error('Compiled provisioning API exited before readiness');
    try {
      const response = await fetch(base + '/api/health/ready');
      if (response.status === 200) return;
    } catch {
      /* Listener is not open yet. */
    }
    await delay(50);
  }
  throw new Error('Compiled provisioning API readiness timed out');
}
async function seed(database: DatabaseFixture): Promise<PlatformScenario> {
  const principalId = randomUUID();
  const credential = createPlatformCredential(principalId);
  const csrf = derivePlatformCsrf(credential);
  const encoded = await new PasswordCodecAdapter().hash(password);
  await database.admin.query('BEGIN');
  try {
    await database.admin.query(
      'INSERT INTO identity.platform_principals(id,email,name,enabled,credential_revision,auth_revision) VALUES($1,$2,$3,true,1,1)',
      [principalId, principalId + '@example.test', 'Synthetic platform administrator'],
    );
    await database.admin.query(
      'INSERT INTO identity.platform_credentials(principal_id,encoded_hash) VALUES($1,$2)',
      [principalId, encoded],
    );
    await database.admin.query(
      "INSERT INTO identity.platform_grants(principal_id,role,enabled,grant_revision) VALUES($1,'platform_admin',true,1)",
      [principalId],
    );
    await database.admin.query(
      "INSERT INTO identity.platform_auth_sessions(id,principal_id,token_hash,csrf_hash,credential_revision,auth_revision,grant_revision,row_version,expires_at) VALUES($1,$2,$3,$4,1,1,1,1,now()+interval '1 hour')",
      [
        randomUUID(),
        principalId,
        createHash('sha256').update(credential).digest(),
        createHash('sha256').update(csrf).digest(),
      ],
    );
    await database.admin.query('COMMIT');
    return { principalId, credential, csrf };
  } catch (error) {
    await database.admin.query('ROLLBACK');
    throw error;
  }
}
export async function openProvisioningHttpFixture(): Promise<ProvisioningHttpFixture> {
  const database = await openDatabaseFixture('generated');
  const deploymentId = 'synthetic-http-' + randomUUID();
  const port = await freePort();
  const base = 'http://127.0.0.1:' + String(port);
  const child = spawn(process.execPath, [new URL('../../dist/main.js', import.meta.url).pathname], {
    stdio: 'ignore',
    env: {
      NODE_ENV: 'test',
      PORT: String(port),
      DATABASE_URL: database.runtimeUrl,
      LOCAL_AUTH_PUBLIC_ORIGIN: publicOrigin,
      PROVISIONING_DEPLOYMENT_ID: deploymentId,
      PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID: 'synthetic',
      PROVISIONING_FINGERPRINT_KEYS: JSON.stringify({
        synthetic: Buffer.alloc(32, 24).toString('base64url'),
      }),
    },
  });
  try {
    await waitReady(child, base);
  } catch (error) {
    await stop(child);
    await database.close();
    throw error;
  }
  const endpoint = base + '/api/v1/platform/workspaces';
  return {
    database,
    deploymentId,
    endpoint,
    seed: () => seed(database),
    post: (scenario, body, headers = {}) =>
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: publicOrigin,
          cookie: 'mb_platform_session=' + scenario.credential,
          'x-csrf-token': scenario.csrf,
          ...headers,
        },
        body: JSON.stringify(body),
      }),
    close: async () => {
      await stop(child);
      await database.close();
    },
  };
}

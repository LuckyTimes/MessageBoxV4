import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  MessageBoxApiError,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalSessionResponse,
} from '@app/contracts';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import { compiledSelfClosure } from './membership-self-mutation.js';

export const tenantAuditOrigin = 'https://tenant-audit.example.invalid';
export type TenantAuditSubject = AccessScenario & Readonly<{ csrf: string }>;
type ChildExit = Readonly<{ code: number | null; signal: NodeJS.Signals | null }>;
type ChildState = Readonly<{
  process: ChildProcess;
  exit: Promise<ChildExit>;
  origin: string;
  key: string | undefined;
}>;
const messageSchema = z.object({
  kind: z.enum(['ready', 'error', 'armed', 'read-held', 'blocked']),
});

async function port(): Promise<number> {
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
function cookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((v) => v.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique authentication cookie');
  return value;
}
async function admission(runtimeUrl: string) {
  const directory = new URL('../../../../.cache/messagebox-v4/MB4-020/', import.meta.url);
  const manifest = z
    .object({
      marker: z.literal('messagebox-synthetic-database-v1'),
      database: z.literal('mb4_synthetic_verify'),
      generatedBatch: z.enum(['045_001', '052_003']),
      generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
      runtimeUrl: z.url(),
    })
    .parse(JSON.parse(await readFile(new URL('runtime-fixture.json', directory), 'utf8')));
  const url = new URL(runtimeUrl);
  if (
    url.href !== new URL(manifest.runtimeUrl).href ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '15433' ||
    url.pathname !== '/mb4_synthetic_verify' ||
    url.username !== 'mb4_runtime'
  )
    throw new Error('Unsafe audit fixture target');
  if (manifest.generatedBatch === '052_003') await admittedPolicyReceipt();
  const file = 'generated-batch-' + manifest.generatedBatch + '.json';
  const receipt = await readFile(new URL(file, directory));
  if (createHash('sha256').update(receipt).digest('hex') !== manifest.generatedReceiptSha256)
    throw new Error('Audit fixture generated receipt mismatch');
  return manifest;
}
async function sourcePins(): Promise<string> {
  const path = '.cache/messagebox-v4/MB4-032/tenant-audit-pins-' + randomUUID() + '.json';
  await mkdir('.cache/messagebox-v4/MB4-032', { recursive: true });
  const hashes = await compiledSelfClosure();
  await writeFile(path, JSON.stringify(hashes));
  return path;
}
async function launch(access: AccessFixture, hasKey: boolean): Promise<ChildState> {
  const admitted = await admission(access.database.runtimeUrl);
  const selectedPort = await port();
  const key = hasKey ? randomBytes(32).toString('base64url') : undefined;
  const pins = await sourcePins();
  const child = spawn(
    process.execPath,
    [new URL('./tenant-admin-http-child.mjs', import.meta.url).pathname],
    {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: {
        NODE_ENV: 'test',
        PORT: String(selectedPort),
        CORS_ORIGINS: '',
        DATABASE_URL: access.database.runtimeUrl,
        LOCAL_AUTH_PUBLIC_ORIGIN: tenantAuditOrigin,
        LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
        ...(key === undefined ? {} : { LIST_CURSOR_KEY: key }),
        MB4_GENERATED_BATCH: admitted.generatedBatch,
        MB4_GENERATED_RECEIPT: admitted.generatedReceiptSha256,
        MB4_SOURCE_PINS: pins,
      },
    },
  );
  const exit = new Promise<ChildExit>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      resolve({ code, signal });
    });
  });
  return { process: child, exit, origin: 'http://127.0.0.1:' + String(selectedPort), key };
}
export class TenantAuditHttp {
  readonly exits: ChildExit[] = [];
  private readonly bootstraps = new Set<string>();
  private readonly denials = new Set<string>();
  constructor(
    readonly access: AccessFixture,
    private readonly child: ChildState,
  ) {}
  get key(): string {
    if (this.child.key === undefined) throw new Error('No configured fixture cursor key');
    return this.child.key;
  }
  get origin(): string {
    return this.child.origin;
  }
  signal(kind: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        finish(new Error('Child signal timeout: ' + kind));
      }, 5000);
      const finish = (error?: Error) => {
        clearTimeout(timer);
        this.child.process.off('message', onMessage);
        if (error) reject(error);
        else resolve();
      };
      const onMessage = (value: unknown) => {
        const parsed = messageSchema.safeParse(value);
        if (!parsed.success) {
          finish(new Error('Invalid child reply'));
          return;
        }
        if (parsed.data.kind === 'error') {
          finish(new Error('Audit child failed'));
          return;
        }
        if (parsed.data.kind === kind) finish();
      };
      this.child.process.on('message', onMessage);
      void this.child.exit.then(() => {
        finish(new Error('Child exited before signal'));
      }, reject);
    });
  }
  async arm(tenantId: string): Promise<void> {
    const ready = this.signal('armed');
    this.child.process.send({ kind: 'arm', tenantId });
    await ready;
  }
  release(): void {
    this.child.process.send({ kind: 'release' });
  }
  async list(
    subject?: TenantAuditSubject,
    query = '',
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const response = await fetch(this.origin + '/api/v1/tenant-admin/events' + query, {
      headers: { ...(subject === undefined ? {} : { cookie: subject.cookie }), ...headers },
    });
    return this.track(response);
  }
  async track(response: Response): Promise<Response> {
    if (response.status >= 400) {
      const error = MessageBoxApiError.parse(await response.clone().json());
      this.denials.add(error.error.correlationId);
    }
    return response;
  }
  bootstrapCookie(response: Response, name: string): string {
    const value = cookie(response, name);
    const hash = createHash('sha256')
      .update(value.slice(name.length + 1))
      .digest('hex');
    this.bootstraps.add(hash);
    return value;
  }
  async seed(
    role: 'tenant_admin' | 'manager' | 'supervisor' = 'tenant_admin',
    owner = true,
  ): Promise<TenantAuditSubject> {
    const scenario = await this.access.seed({
      role: role === 'supervisor' ? 'manager' : role,
      actorOwner: owner,
    });
    if (role === 'supervisor')
      await this.access.database.admin.query(
        "UPDATE identity.memberships SET role='supervisor' WHERE tenant_id=$1 AND user_id=$2",
        [scenario.tenantId, scenario.actorId],
      );
    return this.login(scenario);
  }
  async login(scenario: AccessScenario, userId = scenario.actorId): Promise<TenantAuditSubject> {
    const bootResponse = await fetch(this.origin + '/api/v1/auth/bootstrap');
    const bootstrap = await this.bootstrap(bootResponse);
    const response = await fetch(this.origin + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: tenantAuditOrigin,
        cookie: this.bootstrapCookie(bootResponse, 'mb_auth_bootstrap'),
        'x-csrf-token': bootstrap.csrfToken,
      },
      body: JSON.stringify({
        tenantId: scenario.tenantId,
        email: userId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
    });
    if (response.status !== 200) throw new Error('Actual public login failed');
    const view = MessageBoxLocalSessionResponse.parse(await response.json());
    if (view.state !== 'authenticated') throw new Error('Missing authenticated session');
    return {
      ...scenario,
      actorId: userId,
      cookie: cookie(response, 'mb_session'),
      csrf: view.csrfToken,
    };
  }
  private async bootstrap(response: Response): Promise<MessageBoxLocalBootstrapResponse> {
    const status = response.status;
    const body: unknown = await response.json().catch(() => null);
    if (status !== 200) {
      const error = MessageBoxApiError.safeParse(body);
      if (error.success) {
        this.denials.add(error.data.error.correlationId);
        throw new Error(
          'Public bootstrap failed: status=' +
            String(status) +
            ' code=' +
            error.data.error.code +
            ' correlation=' +
            error.data.error.correlationId,
        );
      }
      throw new Error('Public bootstrap protocol failure: status=' + String(status));
    }
    const success = MessageBoxLocalBootstrapResponse.safeParse(body);
    if (!success.success)
      throw new Error('Public bootstrap protocol failure: status=' + String(status));
    return success.data;
  }
  patch(subject: TenantAuditSubject, body: Record<string, unknown>): Promise<Response> {
    return fetch(this.origin + '/api/v1/memberships/' + subject.actorId, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        origin: tenantAuditOrigin,
        cookie: subject.cookie,
        'x-csrf-token': subject.csrf,
      },
      body: JSON.stringify({ expectedConfigVersion: '1', ...body }),
    });
  }
  async close(): Promise<void> {
    const timer = setTimeout(() => this.child.process.kill('SIGKILL'), 5000);
    try {
      if (this.child.process.connected) this.child.process.send({ kind: 'close' });
      const exit = await this.child.exit;
      this.exits.push(exit);
    } finally {
      clearTimeout(timer);
      await this.access.database.admin.query(
        'DELETE FROM audit.platform_security_failures WHERE correlation_id=ANY($1::uuid[])',
        [[...this.denials]],
      );
      await this.access.database.admin.query(
        'DELETE FROM identity.local_auth_bootstraps WHERE token_hash=ANY($1::bytea[])',
        [[...this.bootstraps].map((value) => Buffer.from(value, 'hex'))],
      );
      await this.access.close();
    }
  }
}
export async function openTenantAuditHttp(hasKey = true): Promise<TenantAuditHttp> {
  const access = await openAccessFixture();
  let http: TenantAuditHttp | undefined;
  try {
    http = new TenantAuditHttp(access, await launch(access, hasKey));
    await http.signal('ready');
    return http;
  } catch (error) {
    if (http) await http.close();
    else await access.close();
    throw error;
  }
}

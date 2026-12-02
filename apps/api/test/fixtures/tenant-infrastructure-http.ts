import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { once } from 'node:events';
import { z } from 'zod';
import type {
  TenantInfrastructureFixture,
  InfrastructureScenario,
} from './tenant-infrastructure.js';

const reply = z.object({
  id: z.string(),
  type: z.enum(['ready', 'ok', 'error']),
  origin: z.string().optional(),
  code: z.string().optional(),
  resolutions: z.number().optional(),
});
type Reply = z.infer<typeof reply>;
export interface InfrastructureHttpResponse {
  readonly status: number;
  readonly body: unknown;
}
export interface InfrastructureHttpOptions {
  readonly accountId?: string;
  readonly provider?: string;
  readonly method?: string;
  readonly cookie?: string;
  readonly authorization?: string;
  readonly query?: string;
  readonly body?: object;
}
function rpc(child: ChildProcess, command: string, payload: object): Promise<Reply> {
  const id = randomUUID();
  return new Promise<Reply>((resolve, reject) => {
    const timer = setTimeout(() => {
      finish(new Error('Fixture IPC timeout'));
    }, 10000);
    function finish(error?: Error, value?: Reply): void {
      clearTimeout(timer);
      child.off('message', receive);
      if (error) reject(error);
      else if (value) resolve(value);
    }
    function receive(message: unknown): void {
      const parsed = reply.safeParse(message);
      if (!parsed.success || parsed.data.id !== id) return;
      if (parsed.data.type === 'error') finish(new Error('Fixture IPC refused'));
      else finish(undefined, parsed.data);
    }
    child.on('message', receive);
    child.send({ id, command, payload }, (error) => {
      if (error) finish(error);
    });
  });
}
async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  const timer = setTimeout(() => {
    child.kill('SIGKILL');
  }, 5000);
  try {
    await exited;
  } finally {
    clearTimeout(timer);
  }
}
export class InfrastructureHttpFixture {
  private constructor(
    private readonly child: ChildProcess,
    readonly origin: string,
  ) {}
  static async open(infra: TenantInfrastructureFixture): Promise<InfrastructureHttpFixture> {
    const child = spawn(
      process.execPath,
      [new URL('./tenant-infrastructure-http-child.mjs', import.meta.url).pathname],
      {
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        env: {
          NODE_ENV: 'test',
          PORT: '3000',
          DATABASE_URL: infra.access.database.runtimeUrl,
          LOCAL_AUTH_PUBLIC_ORIGIN: 'https://infrastructure.example.invalid',
          LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
        },
      },
    );
    try {
      const result = await rpc(child, 'start', {});
      const origin = z.url().parse(result.origin);
      const url = new URL(origin);
      if (url.hostname !== '127.0.0.1' || url.protocol !== 'http:' || url.pathname !== '/')
        throw new Error('Invalid synthetic HTTP listener');
      return new InfrastructureHttpFixture(child, url.origin);
    } catch (error: unknown) {
      await stop(child);
      throw error;
    }
  }
  async register(scenario: InfrastructureScenario): Promise<void> {
    await rpc(this.child, 'register', {
      tenantId: scenario.tenantId,
      actorUserId: scenario.actorId,
      accountId: scenario.accountId,
    });
  }
  async resolutions(): Promise<number> {
    return z.number().parse((await rpc(this.child, 'stats', {})).resolutions);
  }
  call(
    scenario: InfrastructureScenario | null,
    options: InfrastructureHttpOptions = {},
  ): Promise<InfrastructureHttpResponse> {
    const path =
      '/api/v1/__fixture/tenant-infrastructure/' +
      encodeURIComponent(options.provider ?? 'telegram') +
      '/' +
      encodeURIComponent(options.accountId ?? scenario?.accountId ?? randomUUID()) +
      (options.query ?? '');
    const body = options.body === undefined ? '' : JSON.stringify(options.body);
    return new Promise((resolve, reject) => {
      const outgoing = request(
        this.origin + path,
        {
          method: options.method ?? 'GET',
          headers: {
            cookie: options.cookie ?? (scenario ? 'mb_session=' + scenario.cookie : ''),
            ...(options.authorization === undefined
              ? {}
              : { authorization: options.authorization }),
            'content-type': 'application/json',
            'content-length': Buffer.byteLength(body),
          },
        },
        (response) => {
          let text = '';
          response.setEncoding('utf8');
          response.on('data', (chunk: string) => {
            text += chunk;
          });
          response.on('end', () => {
            try {
              const parsed: unknown = JSON.parse(text);
              resolve({ status: response.statusCode ?? 0, body: parsed });
            } catch (error: unknown) {
              reject(
                error instanceof Error
                  ? error
                  : new Error('Fixture HTTP response failed', { cause: error }),
              );
            }
          });
        },
      );
      outgoing.on('error', reject);
      outgoing.end(body);
    });
  }
  close(): Promise<void> {
    return stop(this.child);
  }
}

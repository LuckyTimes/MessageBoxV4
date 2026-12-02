import type {
  OutgoingPayloadControl,
  OutgoingProofControl,
} from './outgoing-native-payload-types.js';
export type {
  OutgoingPayloadControl,
  OutgoingProofControl,
} from './outgoing-native-payload-types.js';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { PolicyScenario } from './user-group-policy.js';
import { closePolicyHttpChild, type PolicyChildExit } from './user-policy-http-close.js';

const eventSchema = z.object({
  type: z.enum([
    'ready',
    'armed',
    'released',
    'paused',
    'scope',
    'attempt',
    'commit',
    'fault',
    'dropped',
    'payload',
    'proof-result',
    'proof-reached',
    'proof-entered',
    'proof-closed',
    'connection-closed',
    'login-bucket',
    'budget-ip',
    'account-state',
    'receipt-capture',
    'fatal',
  ]),
  phase: z
    .enum(['admission', 'create', 'config', 'observe', 'parsers', 'hooks', 'listen'])
    .optional(),
  errorClass: z
    .string()
    .regex(/^[A-Z][A-Za-z0-9]{1,79}$/u)
    .optional(),
  dependency: z
    .string()
    .regex(/^[A-Z][A-Za-z0-9]{1,79}$/u)
    .optional(),
  diagnosticCode: z.enum(['ECONNREFUSED', 'ENOENT', '28P01', '42501', '42P01', '42703']).optional(),
  locations: z
    .array(z.string().regex(/^[a-z0-9.-]+\.(?:js|mjs|ts):\d+:\d+$/u))
    .max(5)
    .optional(),
  pid: z.int().positive().optional(),
  url: z.url().optional(),
  operationId: z.string().optional(),
  first: z.int().optional(),
  second: z.int().optional(),
  acquired: z.boolean().optional(),
  shared: z.boolean().optional(),
  stage: z.string().optional(),
  count: z.int().optional(),
  requestId: z.uuid().optional(),
  actorId: z.uuid().optional(),
  tenantId: z.uuid().optional(),
  code: z.string().optional(),
  denied: z.boolean().optional(),
  accountId: z.uuid().optional(),
  changed: z.boolean().optional(),
  enabled: z.boolean().optional(),
  nativeConnected: z.boolean().nullable().optional(),
  configVersion: z.int().nonnegative().optional(),
  accountGeneration: z.int().nonnegative().optional(),
  digest: z
    .string()
    .regex(/^[a-f0-9]{64}$/u)
    .optional(),
});
export type OutgoingNativeEvent = z.infer<typeof eventSchema>;
export type OutgoingArm = Readonly<{
  type: 'arm';
  tenantId: string;
  subjectId: string;
  accountId: string;
  operation: 'send' | 'session' | 'transfer' | 'policy' | 'account';
  action: 'pause' | 'fault' | 'drop' | 'disconnect';
  stage:
    | 'authorized'
    | 'message'
    | 'attempt'
    | 'outbox'
    | 'command'
    | 'change-intent'
    | 'before-commit'
    | 'committed'
    | 'policy'
    | 'account';
}>;
export type OutgoingAccountControl = Readonly<{
  type: 'account-enabled';
  tenantId: string;
  actorId: string;
  accountId: string;
  enabled: boolean;
  cookie: string;
  csrf: string;
}>;
export type OutgoingControl =
  | OutgoingArm
  | OutgoingAccountControl
  | OutgoingPayloadControl
  | OutgoingProofControl
  | Readonly<{ type: 'release' | 'reset' }>;
export class OutgoingNativeClient {
  readonly events: OutgoingNativeEvent[] = [];
  readonly exits: PolicyChildExit[] = [];
  private child: ChildProcess | undefined;
  private environment: NodeJS.ProcessEnv | undefined;
  base = '';
  constructor(
    private readonly entrypoint = new URL('./outgoing-native-child.mjs', import.meta.url),
  ) {}
  async start(runtimeUrl: string, controlled = true): Promise<void> {
    if (this.child?.connected) throw new Error('Outgoing child already running');
    this.environment ??= {
      NODE_ENV: 'test',
      PORT: '3000',
      DATABASE_URL: runtimeUrl,
      LOCAL_AUTH_PUBLIC_ORIGIN: 'https://user-policy.example.invalid',
      LOCAL_AUTH_RATE_KEY: this.key(runtimeUrl, 'rate'),
      HISTORY_CURSOR_KEY: this.key(runtimeUrl, 'history'),
      LIST_CURSOR_KEY: this.key(runtimeUrl, 'list'),
    };
    const offset = this.events.length;
    this.child = spawn(process.execPath, [this.entrypoint.pathname], {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: { ...this.environment, MB4_040_CONTROLLED_PAYLOAD: controlled ? '1' : '0' },
    });
    this.child.once('exit', (code, signal) => {
      this.exits.push({ code, signal, forced: signal === 'SIGKILL' });
    });
    this.child.on('message', (input: unknown) => {
      const parsed = eventSchema.safeParse(input);
      if (parsed.success) this.events.push(parsed.data);
    });
    const ready = await this.wait('ready', offset);
    const url = new URL(z.url().parse(ready.url));
    if (url.hostname !== '127.0.0.1' || url.protocol !== 'http:' || ready.pid !== this.child.pid)
      throw new Error('Outgoing child identity mismatch');
    this.base = url.origin;
  }
  private key(runtimeUrl: string, purpose: string): string {
    return createHash('sha256')
      .update('MB4-040-native-' + purpose + '-v1\0')
      .update(runtimeUrl)
      .digest('base64url');
  }
  async budgetDigest(): Promise<string> {
    const offset = this.events.length;
    await fetch(this.base + '/api/v1/auth/session', { signal: AbortSignal.timeout(4000) });
    return z
      .string()
      .regex(/^[a-f0-9]{64}$/u)
      .parse((await this.wait('budget-ip', offset)).digest);
  }
  async control(command: OutgoingControl): Promise<void> {
    const offset = this.events.length;
    if (!this.child?.connected) throw new Error('Outgoing child disconnected');
    this.child.send(command);
    await this.wait(command.type === 'release' ? 'released' : 'armed', offset);
  }
  wait(type: OutgoingNativeEvent['type'], from = 0): Promise<OutgoingNativeEvent> {
    const found = this.events.slice(from).find((e) => e.type === type);
    if (found) return Promise.resolve(found);
    const child = this.child;
    if (!child) throw new Error('Outgoing child absent');
    return new Promise((resolve, reject) => {
      const dispose = (): void => {
        clearTimeout(timer);
        child.off('message', receive);
        child.off('exit', stopped);
      };
      const stopped = (): void => {
        dispose();
        reject(new Error('Outgoing child stopped'));
      };
      const receive = (value: unknown): void => {
        const parsed = eventSchema.safeParse(value);
        if (!parsed.success) return;
        if (parsed.data.type === 'fatal') {
          stopped();
          return;
        }
        if (parsed.data.type === type) {
          dispose();
          resolve(parsed.data);
        }
      };
      const timer = setTimeout(
        () => {
          dispose();
          reject(new Error('Outgoing native event deadline'));
        },
        type === 'ready' ? 12000 : 4000,
      );
      child.on('message', receive);
      child.once('exit', stopped);
    });
  }
  headers(actor: PolicyScenario): Record<string, string> {
    return {
      cookie: actor.cookie,
      'x-csrf-token': actor.csrf,
      origin: 'https://user-policy.example.invalid',
      'content-type': 'application/json',
    };
  }
  post(actor: PolicyScenario, path: string, body: unknown): Promise<Response> {
    return this.raw(path, JSON.stringify(body), this.headers(actor));
  }
  raw(path: string, body: string, headers: Record<string, string>): Promise<Response> {
    return fetch(this.base + '/api/v1/' + path, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(4000),
    });
  }
  get(actor: PolicyScenario, path: string): Promise<Response> {
    return fetch(this.base + '/api/v1/' + path, {
      headers: this.headers(actor),
      signal: AbortSignal.timeout(4000),
    });
  }
  async recoverExpectedCrash(): Promise<void> {
    const child = this.child;
    if (!child) throw new Error('Expected crash child absent');
    if (child.exitCode === null && child.signalCode === null)
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('Expected crash observation deadline'));
        }, 1000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    if (child.signalCode !== 'SIGKILL' || child.exitCode !== null)
      throw new Error('Expected actual SIGKILL exit');
    this.child = undefined;
  }
  async close(): Promise<void> {
    try {
      await closePolicyHttpChild(this.child);
    } finally {
      this.child = undefined;
    }
  }
}

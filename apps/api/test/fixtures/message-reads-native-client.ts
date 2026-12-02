import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import type { AccessScenario } from './access.js';
import type { PolicyScenario } from './user-group-policy.js';
import { uniqueCookie, successfulJson } from './user-policy-http-response.js';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { closePolicyHttpChild, type PolicyChildExit } from './user-policy-http-close.js';
export const nativeEventSchema = z.object({
  type: z.enum([
    'ready',
    'armed',
    'paused',
    'held',
    'writer-done',
    'scope',
    'fault',
    'attempt',
    'fatal',
    'dropped',
  ]),
  pid: z.number().int().positive().optional(),
  url: z.url().optional(),
  first: z.number().int().optional(),
  second: z.number().int().optional(),
  shared: z.boolean().optional(),
  acquired: z.boolean().optional(),
  mode: z.string().optional(),
  code: z.string().optional(),
  stage: z.string().optional(),
});
export type NativeEvent = z.infer<typeof nativeEventSchema>;
export type NativeIdentity = Readonly<{
  cookie: string;
  tenantId: string;
  subjectId: string;
  accountId: string;
}>;
export type NativeCommand = Readonly<{
  type: 'arm' | 'hold' | 'release-read' | 'release-writer';
  mode?: string;
  cookie?: string;
  tenantId?: string;
  subjectId?: string;
  accountId?: string;
}>;
export class MessageReadsNativeClient {
  readonly events: NativeEvent[] = [];
  exit: PolicyChildExit | null = null;
  private child: ChildProcess | undefined;
  base = '';
  async start(runtimeUrl: string): Promise<void> {
    this.child = spawn(
      process.execPath,
      [new URL('./message-reads-native-child.mjs', import.meta.url).pathname],
      {
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        env: {
          NODE_ENV: 'test',
          PORT: '3000',
          DATABASE_URL: runtimeUrl,
          LOCAL_AUTH_PUBLIC_ORIGIN: 'https://user-policy.example.invalid',
          LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
          HISTORY_CURSOR_KEY: randomBytes(32).toString('base64url'),
        },
      },
    );
    this.child.on('message', (value: unknown) => {
      const parsed = nativeEventSchema.safeParse(value);
      if (parsed.success) this.events.push(parsed.data);
    });
    const event = await this.wait('ready');
    const url = new URL(z.url().parse(event.url));
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || event.pid !== this.child.pid)
      throw new Error('Native child identity mismatch');
    this.base = url.origin;
  }
  send(command: NativeCommand): void {
    if (!this.child?.connected) throw new Error('Native child disconnected');
    this.child.send(command);
  }
  async request(command: NativeCommand, type: NativeEvent['type']): Promise<NativeEvent> {
    const index = this.events.length;
    this.send(command);
    return this.wait(type, () => true, index);
  }
  wait(
    type: NativeEvent['type'],
    matches: (event: NativeEvent) => boolean = () => true,
    from = 0,
  ): Promise<NativeEvent> {
    const current = this.events.slice(from).find((event) => event.type === type && matches(event));
    if (current) return Promise.resolve(current);
    const child = this.child;
    if (!child) throw new Error('Native child absent');
    return new Promise((resolve, reject) => {
      const dispose = (): void => {
        clearTimeout(timer);
        child.off('message', message);
        child.off('exit', stopped);
      };
      const stopped = (): void => {
        dispose();
        reject(new Error('Native child stopped'));
      };
      const message = (value: unknown): void => {
        const parsed = nativeEventSchema.safeParse(value);
        if (!parsed.success) return;
        if (parsed.data.type === 'fatal') {
          stopped();
          return;
        }
        if (parsed.data.type === type && matches(parsed.data)) {
          dispose();
          resolve(parsed.data);
        }
      };
      const timer = setTimeout(() => {
        dispose();
        reject(new Error('Native event deadline'));
      }, 15000);
      child.on('message', message);
      child.once('exit', stopped);
    });
  }
  async close(): Promise<void> {
    this.exit = await closePolicyHttpChild(this.child);
  }
}
export class MessageReadsAuth {
  readonly hashes = new Set<string>();
  constructor(private readonly client: MessageReadsNativeClient) {}
  async login(s: PolicyScenario): Promise<PolicyScenario> {
    const bootstrap = await fetch(this.client.base + '/api/v1/auth/bootstrap');
    const cookie = uniqueCookie(bootstrap, 'mb_auth_bootstrap');
    this.hashes.add(
      createHash('sha256').update(cookie.slice('mb_auth_bootstrap='.length), 'ascii').digest('hex'),
    );
    const anonymous = MessageBoxLocalBootstrapResponse.parse(
      await successfulJson(bootstrap, 'NATIVE_BOOTSTRAP'),
    );
    const response = await fetch(this.client.base + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://user-policy.example.invalid',
        cookie,
        'x-csrf-token': anonymous.csrfToken,
      },
      body: JSON.stringify({
        tenantId: s.tenantId,
        email: s.actorId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = MessageBoxLocalSessionResponse.parse(
      await successfulJson(response, 'NATIVE_LOGIN'),
    );
    if (
      result.state !== 'authenticated' ||
      result.principal.tenantId !== s.tenantId ||
      result.principal.userId !== s.actorId
    )
      throw new Error('Native authenticated identity mismatch');
    return {
      ...s,
      cookie: uniqueCookie(response, 'mb_session'),
      csrf: result.csrfToken,
      sessionId: result.principal.sessionId,
      membershipId: result.principal.membershipId,
    };
  }
  headers(s: AccessScenario): Record<string, string> {
    return { cookie: s.cookie };
  }
}

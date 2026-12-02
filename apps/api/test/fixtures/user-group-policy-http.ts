import {
  sessionImmutable,
  channelConsent,
  transferControl,
  attachment,
  bindingScope,
} from './user-policy-http-control.js';
import { z } from 'zod';
import type { AccessScenario } from './access.js';
import {
  eventSchema,
  type PolicyEvent,
  type PolicyMode,
  type PolicyLogin,
  type EligibilityInput,
  type AttachmentInput,
} from './user-policy-http-events.js';
export type { PolicyEvent, PolicyMode, PolicyLogin } from './user-policy-http-events.js';
import { closePolicyHttpChild } from './user-policy-http-close.js';
import { uniqueCookie, successfulJson } from './user-policy-http-response.js';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';

export const policyOrigin = 'https://user-policy.example.invalid';
export class UserPolicyHttp {
  readonly events: PolicyEvent[] = [];
  readonly bootstrapHashes = new Set<string>();
  exit: Readonly<{ code: number | null; signal: NodeJS.Signals | null; forced: boolean }> | null =
    null;
  private child: ChildProcess | undefined;
  private base = '';
  constructor(private readonly runtimeUrl: string) {}

  async start(historyCursorKey?: string): Promise<void> {
    this.child = spawn(
      process.execPath,
      [new URL('./user-group-policy-http-child.mjs', import.meta.url).pathname],
      {
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        env: {
          NODE_ENV: 'test',
          PORT: '3000',
          DATABASE_URL: this.runtimeUrl,
          LOCAL_AUTH_PUBLIC_ORIGIN: policyOrigin,
          LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
          LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
          HISTORY_CURSOR_KEY: historyCursorKey,
        },
      },
    );
    this.child.on('message', (value: unknown) => {
      const parsed = eventSchema.safeParse(value);
      if (parsed.success) this.events.push(parsed.data);
    });
    const ready = await this.marker('ready');
    const target = new URL(z.url().parse(ready.url));
    if (
      target.protocol !== 'http:' ||
      target.hostname !== '127.0.0.1' ||
      ready.pid !== this.child.pid
    )
      throw new Error('Policy fixture listener or child identity invalid');
    this.base = target.origin;
  }
  marker(type: PolicyEvent['type'], count = 1): Promise<PolicyEvent> {
    const current = this.events.filter((event) => event.type === type)[count - 1];
    if (current) return Promise.resolve(current);
    const child = this.child;
    if (!child) throw new Error('Policy child not started');
    return new Promise((resolve, reject) => {
      const dispose = () => {
        clearTimeout(timer);
        child.off('message', message);
        child.off('exit', exited);
        child.off('error', failed);
      };
      const message = (value: unknown) => {
        const parsed = eventSchema.safeParse(value);
        if (!parsed.success) return;
        if (parsed.data.type === 'fatal') {
          dispose();
          reject(new Error('Policy child failed at ' + String(parsed.data.stage)));
        } else if (parsed.data.type === type) {
          const selected = this.events.filter((event) => event.type === type)[count - 1];
          if (selected) {
            dispose();
            resolve(selected);
          }
        }
      };
      const exited = () => {
        dispose();
        reject(new Error('Policy child exited before ' + type));
      };
      const failed = () => {
        dispose();
        reject(new Error('Policy child IPC process error'));
      };
      const timer = setTimeout(() => {
        dispose();
        reject(new Error('Policy marker deadline: ' + type));
      }, 15000);
      child.on('message', message);
      child.once('exit', exited);
      child.once('error', failed);
    });
  }
  async login(s: AccessScenario): Promise<PolicyLogin> {
    const bootstrap = await fetch(this.base + '/api/v1/auth/bootstrap');
    const bootstrapCookie =
      bootstrap.status === 200 ? uniqueCookie(bootstrap, 'mb_auth_bootstrap') : undefined;
    if (bootstrapCookie)
      this.bootstrapHashes.add(
        createHash('sha256')
          .update(bootstrapCookie.slice('mb_auth_bootstrap='.length), 'ascii')
          .digest('hex'),
      );

    const anonymous = MessageBoxLocalBootstrapResponse.parse(
      await successfulJson(bootstrap, 'POLICY_BOOTSTRAP'),
    );
    if (!bootstrapCookie) throw new Error('Missing successful policy bootstrap cookie');
    const response = await fetch(this.base + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: policyOrigin,
        cookie: bootstrapCookie,
        'x-csrf-token': anonymous.csrfToken,
      },
      body: JSON.stringify({
        tenantId: s.tenantId,
        email: s.actorId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
    });
    const session = MessageBoxLocalSessionResponse.parse(
      await successfulJson(response, 'POLICY_LOGIN'),
    );
    if (
      session.state !== 'authenticated' ||
      session.principal.tenantId !== s.tenantId ||
      session.principal.userId !== s.actorId
    )
      throw new Error('Policy actual login authority mismatch');
    return {
      ...s,
      cookie: uniqueCookie(response, 'mb_session'),
      csrf: session.csrfToken,
      sessionId: session.principal.sessionId,
      membershipId: session.principal.membershipId,
    };
  }
  headers(s: PolicyLogin): Record<string, string> {
    return {
      'content-type': 'application/json',
      origin: policyOrigin,
      cookie: s.cookie,
      'x-csrf-token': s.csrf,
    };
  }
  get(s: PolicyLogin, overrides: Record<string, string> = {}): Promise<Response> {
    return fetch(this.base + '/api/v1/memberships/' + s.targetId + '/group-policy', {
      headers: { ...this.headers(s), ...overrides },
      signal: AbortSignal.timeout(15000),
    });
  }
  put(
    s: PolicyLogin,
    route: 'groups' | 'send-policy',
    body: unknown,
    overrides: Record<string, string> = {},
  ): Promise<Response> {
    return fetch(this.base + '/api/v1/memberships/' + s.targetId + '/' + route, {
      method: 'PUT',
      headers: { ...this.headers(s), ...overrides },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  }
  accountGroups(
    s: PolicyLogin,
    accountId: string,
    input: Readonly<{ method: 'GET' | 'PUT'; body?: unknown; headers?: Record<string, string> }>,
  ): Promise<Response> {
    const suffix = input.method === 'GET' ? 'group-policy' : 'groups';
    return fetch(this.base + '/api/v1/accounts/' + accountId + '/' + suffix, {
      method: input.method,
      headers: { ...this.headers(s), ...input.headers },
      body: input.body === undefined ? undefined : JSON.stringify(input.body),
      signal: AbortSignal.timeout(15000),
    });
  }
  request(
    s: PolicyLogin,
    input: Readonly<{
      method: 'POST' | 'DELETE';
      path: string;
      body: unknown;
      headers?: Record<string, string>;
    }>,
  ): Promise<Response> {
    return fetch(this.base + '/api/v1/' + input.path, {
      method: input.method,
      headers: { ...this.headers(s), ...input.headers },
      body: JSON.stringify(input.body),
      signal: AbortSignal.timeout(15000),
    });
  }
  async arm(s: PolicyLogin, mode: PolicyMode): Promise<void> {
    const next = this.events.filter((event) => event.type === 'armed').length + 1;
    this.child?.send({
      type: 'arm',
      tenantId: s.tenantId,
      actorId: s.actorId,
      sessionId: s.sessionId,
      targetId: s.targetId,
      mode,
    });
    await this.marker('armed', next);
  }
  async release(): Promise<void> {
    const next = this.events.filter((event) => event.type === 'released').length + 1;
    this.child?.send({ type: 'release' });
    await this.marker('released', next);
  }
  async probe(
    s: PolicyLogin,
    mode: 'shared' | 'exclusive' | 'closed',
    ids: readonly string[],
  ): Promise<PolicyEvent> {
    const next = this.events.filter((event) => event.type === 'probe').length + 1;
    this.child?.send({ type: 'probe', cookie: s.cookie, mode, ids });
    return this.marker('probe', next);
  }
  async immutable(
    s: PolicyLogin,
    input: Readonly<{
      expectedIdentityConfigVersion: string;
      expectedAccessConfigVersion: number;
      groupIds: readonly string[];
    }>,
  ): Promise<PolicyEvent> {
    const next = this.events.filter((event) => event.type === 'immutable').length + 1;
    this.child?.send({
      type: 'immutable',
      cookie: s.cookie,
      csrf: s.csrf,
      userId: s.targetId,
      ...input,
    });
    return this.marker('immutable', next);
  }
  async eligibility(s: PolicyLogin, input: EligibilityInput): Promise<PolicyEvent> {
    const next = this.events.filter((event) => event.type === 'eligibility').length + 1;
    this.child?.send({ type: 'eligibility', cookie: s.cookie, input });
    return this.marker('eligibility', next);
  }
  async attachment(s: PolicyLogin, input: AttachmentInput): Promise<PolicyEvent> {
    return attachment(this.control(), s, input);
  }
  dialogList(s: PolicyLogin, query = ''): Promise<Response> {
    return fetch(this.base + '/api/v1/subjects' + query, {
      headers: { cookie: s.cookie },
      signal: AbortSignal.timeout(15000),
    });
  }
  session(s: PolicyLogin, id: string, query = ''): Promise<Response> {
    return fetch(this.base + '/api/v1/subjects/' + id + '/session' + query, {
      headers: { cookie: s.cookie },
      signal: AbortSignal.timeout(15000),
    });
  }
  sessionEndpoint(id: string): string {
    return this.base + '/api/v1/subjects/' + id + '/session';
  }
  async sessionImmutable(
    s: PolicyLogin,
    subjectId: string,
    clientKey: string,
  ): Promise<PolicyEvent> {
    return sessionImmutable(this.control(), s, subjectId, clientKey);
  }
  async channelConsent(s: PolicyLogin, input: unknown): Promise<PolicyEvent> {
    return channelConsent(this.control(), s, input);
  }
  async transferControl(s: PolicyLogin, input: unknown): Promise<PolicyEvent> {
    return transferControl(this.control(), s, input);
  }
  private control() {
    return { child: this.child, events: this.events, marker: this.marker.bind(this) };
  }
  bindingScope(s: PolicyLogin, mode: string, command: unknown): Promise<PolicyEvent> {
    return bindingScope(this.control(), s, { mode, command });
  }
  async close(): Promise<void> {
    this.exit = await closePolicyHttpChild(this.child);
  }
}

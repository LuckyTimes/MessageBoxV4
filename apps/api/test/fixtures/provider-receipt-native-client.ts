import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, createHmac } from 'node:crypto';
import { z } from 'zod';
import { MessageReadsNativeClient } from './message-reads-native-client.js';
import { closePolicyHttpChild } from './user-policy-http-close.js';
import type { ProviderReceiptKey } from '../../src/platform/config/env.schema.js';
import type { SignedReceipt } from './provider-receipt-wire.js';
const eventSchema = z.object({
  type: z.enum([
    'ready',
    'race-armed',
    'race-paused',
    'race-released',
    'race-cleared',
    'race-fault',
    'holder-ready',
    'holder-done',
    'lock-attempt',
    'drop-scope',
    'transaction-commit',
    'response-dropped',
    'audit-staged',
    'intent-prepared',
    'intent-finished',
    'intent-scope',
    'hook-ready',
    'hook-paused',
    'hook-released',
    'storage-fault',
    'held-issued',
    'held-result',
    'barrier-armed',
    'barrier-released',
    'proof-issued',
    'proof-result',
    'fatal',
    'stream-error',
    'stream-aborted',
  ]),
  pid: z.int().optional(),
  first: z.int().optional(),
  second: z.int().optional(),
  shared: z.boolean().optional(),
  acquired: z.boolean().optional(),
  ordinal: z.int().positive().optional(),
  resources: z.array(z.string()).optional(),
  url: z.url().optional(),
  denied: z.boolean().optional(),
  code: z.string().optional(),
  stage: z.string().optional(),
  event: z.enum(['error', 'aborted']).optional(),
  listeners: z.int().nonnegative().optional(),
  rejected: z.boolean().optional(),
  headersSent: z.boolean().optional(),
  status: z.int().optional(),
});
export type ProviderNativeEvent = z.infer<typeof eventSchema>;
type Event = ProviderNativeEvent;
export type ProviderRaceMode =
  | 'receipt-pause'
  | 'boundary-pause'
  | 'discovery-pause'
  | 'history-pause'
  | 'receipt-fault'
  | 'audit-fault'
  | 'response-drop';
export interface ProviderRaceTarget {
  readonly tenantId: string;
  readonly accountId: string;
  readonly subjectId: string;
  readonly peer: string;
  readonly cookie: string;
}
export type ProofMode = 'fake' | 'copied' | 'purpose' | 'operation' | 'locks' | 'reuse' | 'expired';
export class ProviderReceiptNativeClient extends MessageReadsNativeClient {
  private process: ChildProcess | undefined;
  private readonly rateKey = randomBytes(32).toString('base64url');
  readonly providerEvents: Event[] = [];
  constructor(private readonly keys: readonly ProviderReceiptKey[]) {
    super();
  }
  override async start(runtimeUrl: string): Promise<void> {
    this.process = spawn(
      process.execPath,
      [new URL('./provider-receipt-native-child.mjs', import.meta.url).pathname],
      {
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        env: {
          NODE_ENV: 'test',
          PORT: '3000',
          DATABASE_URL: runtimeUrl,
          LOCAL_AUTH_PUBLIC_ORIGIN: 'https://user-policy.example.invalid',
          LOCAL_AUTH_RATE_KEY: this.rateKey,
          HISTORY_CURSOR_KEY: randomBytes(32).toString('base64url'),
          LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
          MESSAGEBOX_PROVIDER_RECEIPT_KEYS: JSON.stringify(this.keys),
        },
      },
    );
    this.process.on('message', (value: unknown) => {
      const parsed = eventSchema.safeParse(value);
      if (parsed.success) this.providerEvents.push(parsed.data);
    });
    const ready = await this.receive('ready', 0);
    const url = new URL(z.url().parse(ready.url));
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || ready.pid !== this.process.pid)
      throw Error('Actual provider child mismatch');
    this.base = url.origin;
  }
  private receive(
    type: Event['type'],
    from: number,
    timeout = 15000,
    accept: (event: Event) => boolean = () => true,
  ): Promise<Event> {
    const child = this.process;
    if (!child) throw Error('Provider child absent');
    const existing = this.providerEvents.slice(from).find((e) => e.type === type && accept(e));
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const dispose = (): void => {
        clearTimeout(timer);
        child.off('message', message);
        child.off('exit', stopped);
      };
      const stopped = (): void => {
        dispose();
        reject(Error('Provider child stopped'));
      };
      const message = (input: unknown): void => {
        const value = eventSchema.safeParse(input);
        if (!value.success) return;
        if (value.data.type === 'fatal') {
          stopped();
          return;
        }
        if (value.data.type === type && accept(value.data)) {
          dispose();
          resolve(value.data);
        }
      };
      const timer = setTimeout(() => {
        dispose();
        reject(Error('Provider event deadline'));
      }, timeout);
      child.on('message', message);
      child.once('exit', stopped);
    });
  }
  async proof(mode: ProofMode, signed: SignedReceipt): Promise<Event> {
    const from = this.providerEvents.length;
    if (!this.process?.connected) throw Error('Provider child disconnected');
    this.process.send({
      type: 'proof',
      mode,
      body: signed.body.toString('base64'),
      headers: signed.headers,
    });
    return this.receive('proof-result', from);
  }
  async armStorage(
    mode: 'cas' | 'fault',
    target: Readonly<{ tenantId: string; accountId: string; peer: string }>,
  ): Promise<void> {
    await this.control({ type: 'hook-arm', mode, ...target }, 'hook-ready');
  }
  storagePaused(from: number): Promise<Event> {
    return this.receive('hook-paused', from, 1500);
  }
  async releaseStorage(): Promise<void> {
    await this.control({ type: 'hook-release' }, 'hook-released');
  }
  async holdProof(signed: SignedReceipt): Promise<void> {
    await this.control(
      { type: 'held-issue', body: signed.body.toString('base64'), headers: signed.headers },
      'held-issued',
    );
  }
  runHeldProof(): Promise<Event> {
    return this.control({ type: 'held-run' }, 'held-result');
  }
  private control(input: Readonly<Record<string, unknown>>, event: Event['type']): Promise<Event> {
    const from = this.providerEvents.length;
    if (!this.process?.connected) throw Error('Provider child disconnected');
    this.process.send(input);
    return this.receive(event, from, 1500);
  }
  async armRace(mode: ProviderRaceMode, target: ProviderRaceTarget): Promise<void> {
    await this.control({ type: 'race-arm', mode, ...target }, 'race-armed');
  }
  holdRace(mode: 'account' | 'tenant', target: ProviderRaceTarget): Promise<Event> {
    return this.control({ type: 'race-hold', mode, ...target }, 'holder-ready');
  }
  async releaseRace(kind: 'owner' | 'holder'): Promise<void> {
    await this.control({ type: 'race-release', kind }, 'race-released');
  }
  async clearRace(): Promise<void> {
    await this.control({ type: 'race-clear' }, 'race-cleared');
  }
  raceEvent(
    type: Event['type'],
    from: number,
    accept: (event: Event) => boolean = () => true,
  ): Promise<Event> {
    return this.receive(type, from, type === 'lock-attempt' ? 600 : 1500, accept);
  }
  loginBucket(actorId: string): string {
    return createHmac('sha256', Buffer.from(this.rateKey, 'base64url'))
      .update(
        JSON.stringify([
          'messagebox-v4/login-attempt/v1',
          '127.0.0.1',
          actorId + '@example.invalid',
        ]),
        'utf8',
      )
      .digest('hex');
  }
  async armEndBarrier(): Promise<void> {
    const from = this.providerEvents.length;
    if (!this.process?.connected) throw Error('Provider child disconnected');
    this.process.send({ type: 'arm-end-barrier' });
    await this.receive('barrier-armed', from, 1500);
  }
  barrierReleased(from: number): Promise<Event> {
    return this.receive('barrier-released', from, 1500);
  }
  streamError(from: number): Promise<Event> {
    return this.receive('stream-error', from, 1500);
  }
  override async close(): Promise<void> {
    this.exit = await closePolicyHttpChild(this.process);
  }
}

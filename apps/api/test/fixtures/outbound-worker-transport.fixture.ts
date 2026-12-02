import { createHash } from 'node:crypto';
import { createServer, type Server, type IncomingMessage } from 'node:http';
import { z } from 'zod';
const record = z.object({
  tenantId: z.uuid(),
  accountId: z.uuid(),
  providerKey: z.uuid(),
  messageId: z.uuid(),
  conversationId: z.uuid(),
  attemptId: z.uuid(),
  dispatchAdmissionId: z.uuid(),
  nativeIdentityFingerprint: z.string(),
  accountGeneration: z.number(),
  nativeTarget: z.unknown(),
  payloadFingerprint: z.string(),
  nativeTargetFingerprint: z.string(),
});
const request = z.object({ record: record });
type NativeRecord = z.infer<typeof record>;
async function body(input: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of input) {
    if (!Buffer.isBuffer(chunk)) throw new Error('Invalid controlled chunk');
    chunks.push(chunk);
  }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  return value;
}
export class ControlledWorkerTransport {
  mode: 'accepted' | 'lost' | 'unknown' | 'negative' = 'accepted';
  lookup: 'accepted' | 'delivered' | 'not_found' | 'mismatch' = 'accepted';
  readonly sends: NativeRecord[] = [];
  readonly mediaSends: Readonly<{ bytes: number; sha256: string }>[] = [];
  readonly lookups: string[] = [];
  readonly native = new Map<string, NativeRecord>();
  private readonly server: Server;
  private origin = '';
  private heldRequest:
    | Readonly<{
        path: '/send' | '/by-key';
        entered: () => void;
        wait: Promise<void>;
        release: () => void;
      }>
    | undefined;
  constructor() {
    this.server = createServer((input, response) => {
      void this.request(input).then(
        (result) => {
          if (result === null) {
            response.destroy();
            return;
          }
          response.setHeader('Content-Type', 'application/json');
          response.end(JSON.stringify(result));
        },
        () => {
          response.writeHead(500);
          response.end();
        },
      );
    });
  }

  get url(): string {
    return this.origin;
  }
  async start(): Promise<void> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    const address = this.server.address();
    if (!address || typeof address === 'string')
      throw new Error('Controlled transport address absent');
    this.origin = 'http://127.0.0.1:' + String(address.port);
  }
  async close(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.server.close(() => {
        resolve();
      });
    });
  }
  private async request(input: IncomingMessage): Promise<object | null> {
    const value = await body(input);
    if (input.url === '/send') return this.send(value);
    return this.byKey(value);
  }
  private async send(value: unknown): Promise<object | null> {
    {
      const parsed = request.parse(value).record;
      this.sends.push(parsed);
      const media = z.object({ mediaBytes: z.string().nullable() }).parse(value).mediaBytes;
      if (media !== null) {
        const bytes = Buffer.from(media, 'base64');
        this.mediaSends.push({
          bytes: bytes.byteLength,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        });
      }
      await this.waitIfHeld('/send');
      if (this.mode === 'unknown') return { kind: 'unknown', providerKey: parsed.providerKey };
      if (this.mode === 'negative') return this.negative(parsed);
      this.native.set(
        JSON.stringify([parsed.tenantId, parsed.accountId, parsed.providerKey]),
        parsed,
      );
      return this.mode === 'lost'
        ? null
        : {
            kind: 'accepted',
            providerKey: parsed.providerKey,
            externalId: 'native-' + parsed.providerKey,
          };
    }
  }
  private async byKey(value: unknown): Promise<object> {
    const parsed = z
      .object({
        route: z.object({ tenantId: z.uuid(), accountId: z.uuid() }),
        snapshot: z.looseObject({ providerKey: z.uuid() }),
      })
      .parse(value);
    const snapshot = parsed.snapshot;
    this.lookups.push(snapshot.providerKey);
    await this.waitIfHeld('/by-key');
    const found = this.native.get(
      JSON.stringify([parsed.route.tenantId, parsed.route.accountId, snapshot.providerKey]),
    );
    if (!found || this.lookup === 'not_found')
      return { status: 'not_observed', reason: 'not_found' };
    return {
      status: 'observed',
      candidate: {
        snapshot: this.lookup === 'mismatch' ? { ...snapshot, accountGeneration: 999 } : snapshot,
        issuerId: 'controlled-worker-047',
        eventId: 'lookup-' + snapshot.providerKey + '-' + this.lookup,
        externalId: 'native-' + snapshot.providerKey,
        outcome: this.lookup === 'delivered' ? 'delivered' : 'accepted',
        failureReason: null,
        failureRetryable: false,
        deliverySupported: true,
        deliveryNote: null,
      },
    };
  }
  private negative(parsed: NativeRecord): object {
    return {
      kind: 'proven_not_accepted',
      providerKey: parsed.providerKey,
      reason: 'transient',
      evidence: {
        phase: 'before_native_message_initiation',
        dispatchAdmissionId: parsed.dispatchAdmissionId,
        providerKey: parsed.providerKey,
        payloadFingerprint: parsed.payloadFingerprint,
        nativeIdentityFingerprint: parsed.nativeIdentityFingerprint,
        accountGeneration: parsed.accountGeneration,
        runtimeEpoch: 'worker-047-epoch',
        sourceBranch: 'unadmitted-test-negative',
      },
    };
  }
  holdSend(): Promise<void> {
    return this.hold('/send');
  }

  holdLookup(): Promise<void> {
    return this.hold('/by-key');
  }

  private hold(path: '/send' | '/by-key'): Promise<void> {
    if (this.heldRequest) throw new Error('Controlled transport request already held');
    const entered = Promise.withResolvers<undefined>();
    const gate = Promise.withResolvers<undefined>();
    this.heldRequest = {
      path,
      entered: () => {
        entered.resolve(undefined);
      },
      wait: gate.promise,
      release: () => {
        gate.resolve(undefined);
      },
    };
    return entered.promise;
  }

  private async waitIfHeld(path: '/send' | '/by-key'): Promise<void> {
    const held = this.heldRequest;
    if (held?.path !== path) return;
    held.entered();
    await held.wait;
  }

  release(): void {
    this.heldRequest?.release();
    this.heldRequest = undefined;
  }
}

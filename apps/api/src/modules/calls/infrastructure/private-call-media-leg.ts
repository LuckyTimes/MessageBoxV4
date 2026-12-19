import { AsyncLocalStorage } from 'node:async_hooks';
import { WebSocket, type RawData } from 'ws';
import { DomainError } from '#shared/domain/domain-error';
import type { CallMediaBrowserLeg, CallMediaGuard } from '../application/call-media-ingress.js';
import { boundedCall, type CallClock } from '../application/call-control-ports.js';
import { CallUnavailableError } from '../domain/call-control.js';
import type { CallMediaNativeBindings } from './call-media-native-bindings.js';
import { closeMediaSocket, pcmFrame, pcmSender } from '../call-media-websocket.js';
import type { CallMediaLegLifetime } from './managed-call-media-transport.js';
import type { PrivateMediaOffer } from './private-call-media-handshake.js';

type Binding = Readonly<{
  browser: CallMediaBrowserLeg;
  driver: Pick<CallMediaNativeBindings, 'connect' | 'renew'>;
  guard: CallMediaGuard;
  lifetime: CallMediaLegLifetime;
  offer: PrivateMediaOffer;
  clock: CallClock;
  forget: () => void;
}>;

export class PrivateCallMediaLeg {
  // Renew runs in a database checkout. Polls must start in the original socket context.
  private readonly fromHandoff = AsyncLocalStorage.snapshot();
  private readonly terminal = new AbortController();
  private native?: WebSocket;
  private sendNative?: (frame: Buffer) => boolean;
  private watch: NodeJS.Timeout | undefined;
  private nativeCutoff?: NodeJS.Timeout;
  private nativeUntil?: number;

  constructor(private readonly binding: Binding) {}

  start(expiresAt: number): AbortSignal {
    const { browser, lifetime } = this.binding;
    browser.signal.addEventListener('abort', this.aborted);
    lifetime.signal.addEventListener('abort', this.aborted);
    if (browser.signal.aborted || lifetime.signal.aborted) this.aborted();
    else {
      browser.receive((frame) => {
        if (this.allowsPcm() && this.sendNative?.(frame) !== true) this.stop(1011);
      });
      void this.connect(expiresAt).catch((error: unknown) => {
        this.stop(closeCode(error));
      });
    }
    return this.terminal.signal;
  }

  async confirm(validUntil: number): Promise<number> {
    const { driver, offer, clock } = this.binding;
    const sentAt = clock.now();
    const cutoff = Math.min(validUntil, this.nativeUntil ?? validUntil);
    this.requireBeforeCutoff(sentAt, cutoff);
    const signal = AbortSignal.any([this.terminal.signal, AbortSignal.timeout(1800)]);
    const body = await boundedCall(
      driver.renew(
        {
          path: offer.lease.path,
          owner: offer.lease.owner,
        },
        signal,
      ),
      signal,
    );
    const expiry = offer.lease.readExpiry(body, sentAt, cutoff);
    const now = clock.now();
    this.requireBeforeCutoff(now, cutoff);
    if (expiry === null || expiry <= now || signal.aborted) throw new CallUnavailableError();
    // A renewal already checked the current authority under the session locks.
    // Time the next poll from that check, without moving either lease cutoff.
    if (this.watch) {
      clearTimeout(this.watch);
      this.fromHandoff(() => {
        this.scheduleGuard(now - sentAt);
      });
    }
    this.nativeUntil = expiry;
    clearTimeout(this.nativeCutoff);
    this.nativeCutoff = setTimeout(() => {
      this.stop(1008);
    }, expiry - now).unref();
    return expiry;
  }

  private requireBeforeCutoff(now: number, cutoff: number): void {
    if (now < cutoff) return;
    this.stop(1008);
    throw new CallUnavailableError();
  }

  private async connect(expiresAt: number): Promise<void> {
    const { browser, driver, guard, lifetime, offer } = this.binding;
    const signal = AbortSignal.any([this.terminal.signal, AbortSignal.timeout(2000)]);
    const pending = driver.connect({ path: offer.path, headers: offer.headers }, signal);
    const socket = await boundedCall(
      pending.then((result) => {
        if (signal.aborted) closeMediaSocket(result, 1011);
        return result;
      }),
      signal,
    );
    this.native = socket;
    socket.on('error', () => {
      this.stop(1011);
    });
    socket.once('close', () => {
      this.stop(1011);
    });
    if (socket.readyState !== WebSocket.OPEN || socket.extensions !== '')
      throw new CallUnavailableError();
    const ack = awaitNativeAck(socket, this.terminal.signal, offer);
    void ack.catch(() => undefined);
    await guard(() => {
      socket.send(offer.auth.firstFrame(), { binary: false, compress: false });
    });
    await ack;
    this.receiveNative(socket);
    let confirmation: Promise<number> | undefined;
    await guard(() => {
      confirmation = this.confirm(expiresAt);
      void confirmation.catch(() => undefined);
    });
    if (confirmation === undefined) throw new CallUnavailableError();
    await confirmation;
    await guard(() => {
      if (!browser.ready() || this.terminal.signal.aborted) throw new CallUnavailableError();
      lifetime.acknowledge(() => this.nativeUntil ?? 0);
    });
    if (!this.terminal.signal.aborted) this.scheduleGuard();
  }

  private receiveNative(socket: WebSocket): void {
    this.sendNative = pcmSender(socket);
    socket.on('message', (data, binary) => {
      if (!this.allowsPcm()) return;
      const frame = pcmFrame(data);
      if (!binary || frame === undefined) this.stop(1011);
      else if (!this.binding.browser.send(frame)) this.stop(1011);
    });
  }

  private scheduleGuard(elapsed = 0): void {
    const delay = Math.max(0, 750 - Math.max(0, elapsed));
    this.watch = setTimeout(() => {
      this.watch = undefined;
      void this.binding.guard().then(
        () => {
          if (!this.terminal.signal.aborted) this.scheduleGuard();
        },
        (error: unknown) => {
          this.stop(closeCode(error));
        },
      );
    }, delay).unref();
  }

  private allowsPcm(): boolean {
    return (
      this.nativeUntil !== undefined &&
      this.binding.clock.now() < this.nativeUntil &&
      !this.terminal.signal.aborted &&
      this.binding.lifetime.allowsTraffic()
    );
  }

  private readonly aborted = (): void => {
    this.stop(1008);
  };

  private stop(code: 1008 | 1011): void {
    if (this.terminal.signal.aborted) return;
    this.binding.browser.signal.removeEventListener('abort', this.aborted);
    this.binding.lifetime.signal.removeEventListener('abort', this.aborted);
    this.terminal.abort();
    clearTimeout(this.watch);
    clearTimeout(this.nativeCutoff);
    this.binding.forget();
    if (this.native !== undefined) closeMediaSocket(this.native, code);
    this.binding.browser.close(code);
  }
}

async function awaitNativeAck(
  socket: WebSocket,
  terminal: AbortSignal,
  offer: PrivateMediaOffer,
): Promise<void> {
  const signal = AbortSignal.any([terminal, AbortSignal.timeout(3000)]);
  let receive: (data: RawData, binary: boolean) => void = () => undefined;
  const first = new Promise<void>((resolve, reject) => {
    receive = (data, binary) => {
      if (
        !binary &&
        Buffer.isBuffer(data) &&
        data.byteLength <= 1024 &&
        offer.auth.acknowledge(data.toString('utf8'))
      )
        resolve();
      else reject(new CallUnavailableError());
    };
    socket.once('message', receive);
  });
  try {
    await boundedCall(first, signal);
  } finally {
    socket.off('message', receive);
  }
}

function closeCode(error: unknown): 1008 | 1011 {
  return error instanceof DomainError &&
    (error.kind === 'not_found' ||
      error.kind === 'forbidden' ||
      error.kind === 'unauthorized' ||
      error.kind === 'gone')
    ? 1008
    : 1011;
}

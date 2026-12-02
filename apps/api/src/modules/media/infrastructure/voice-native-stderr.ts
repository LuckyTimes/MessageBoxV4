import { createServer, Socket, type Server } from 'node:net';
import { chmod, lstat } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { VoiceRecordingError } from '../domain/voice-recording.js';
import {
  voiceCleanup,
  voiceIdentity,
  voiceSocket,
  voiceUnavailable,
  type VoiceLifetime,
} from './voice-native-slot.js';
/** One private descriptor pair. onread bypasses Readable's allocating pipe path. */
export class VoiceStderrPair {
  readonly reader: Socket;
  private readonly server: Server;
  private peer: Socket | undefined;
  private identity: Stats | undefined;
  private listenerClosed = false;
  private count = 0;
  private readonly buffer = Buffer.alloc(65536);
  private failure: (() => void) | undefined;
  private failed = false;
  private ended = false;
  private readonly readerClosed: Promise<void>;
  private readonly serverClosed: Promise<void>;
  private cleaning: Promise<void> | undefined;
  constructor(
    private readonly path: string,
    private readonly lifetime: VoiceLifetime,
  ) {
    this.server = createServer({ allowHalfOpen: true });
    this.server.maxConnections = 1;
    this.serverClosed = new Promise((resolve) => {
      this.server.once('close', () => {
        resolve();
      });
    });
    this.server.on('error', () => {
      this.fail();
    });
    this.reader = new Socket({
      allowHalfOpen: false,
      onread: {
        buffer: this.buffer,
        callback: (size, bytes) => this.receive(size, bytes),
      },
    });
    this.reader.on('error', () => {
      this.fail();
    });
    this.reader.on('end', () => {
      this.ended = true;
    });
    this.readerClosed = new Promise((resolve) => {
      this.reader.once('close', () => {
        resolve();
      });
    });
  }
  async connect(): Promise<void> {
    this.lifetime.assertWork();
    await new Promise<void>((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen({ path: this.path, backlog: 1 }, () => {
        this.server.removeListener('error', reject);
        resolve();
      });
    });
    await chmod(this.path, 0o600);
    this.identity = await lstat(this.path);
    voiceSocket(this.identity);
    this.lifetime.assertWork();
    await new Promise<void>((resolve, reject) => {
      this.server.once('connection', (peer) => {
        this.peer = peer;
        peer.pause();
        peer.on('error', () => {
          this.fail();
        });
        this.reader.removeListener('error', reject);
        resolve();
      });
      this.reader.once('error', reject);
      this.reader.connect(this.path);
    });
    await this.closeListener();
    this.lifetime.assertWork();
  }
  inherit(failure: () => void): Socket {
    this.failure = failure;
    if (!this.peer || this.failed) voiceUnavailable();
    return this.peer;
  }
  spawned(): void {
    this.peer?.destroy();
  }
  async wait(): Promise<void> {
    await this.readerClosed;
    if (!this.ended || this.failed) throw new VoiceRecordingError('invalid');
    await this.serverClosed;
  }
  async cleanup(): Promise<void> {
    if (this.cleaning) return this.cleaning;
    this.cleaning = this.disposePair();
    return this.cleaning;
  }
  private async disposePair(): Promise<void> {
    this.peer?.destroy();
    this.reader.destroy();
    await this.readerClosed;
    await this.closeListener();
    await this.serverClosed;
  }
  private receive(size: number, bytes: Uint8Array): boolean {
    this.count += size;
    if (
      bytes !== this.buffer ||
      size <= 0 ||
      size > 65536 ||
      this.count > 65536 ||
      this.reader.readableLength !== 0
    ) {
      this.fail();
      return false;
    }
    return true;
  }
  private fail(): void {
    this.failed = true;
    this.failure?.();
  }
  async validateCleanup(): Promise<void> {
    if (this.listenerClosed) {
      const existing = await lstat(this.path).then(
        () => true,
        (error: unknown) => {
          if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
          throw error;
        },
      );
      if (existing) voiceUnavailable();
      return;
    }
    if (!this.identity || this.lifetime.quarantined) voiceUnavailable();
    const actual = await lstat(this.path);
    voiceCleanup(this.lifetime);
    voiceSocket(actual);
    voiceIdentity(actual, this.identity);
  }
  private async closeListener(): Promise<void> {
    if (this.listenerClosed) return;
    await this.validateCleanup();
    // libuv unlinks on close. Never invoke it after observed pathname replacement.
    this.server.close();
    this.listenerClosed = true;
  }
}

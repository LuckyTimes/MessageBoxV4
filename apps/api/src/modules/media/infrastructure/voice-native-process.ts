import { spawn, type ChildProcess } from 'node:child_process';
import type { Readable } from 'node:stream';
import {
  VoiceNativeProcess,
  VoiceRecordingError,
  type VoiceNativeHandle,
  type VoiceNativeRequest,
} from '../domain/voice-recording.js';
import { voiceNativeArguments } from './voice-native-arguments.js';
import {
  voiceNativeEnvironment,
  voiceUnavailable,
  type VoiceLifetime,
} from './voice-native-slot.js';
import type { Stream } from 'node:stream';
export interface VoiceStderr {
  inherit(failure: () => void): Stream;
  spawned(): void;
  wait(): Promise<void>;
  cleanup(): Promise<void>;
}

export interface VoiceProcessContext {
  readonly lifetime: VoiceLifetime;
  readonly leaseFd: number;
  readonly maximumBytes: number;
  readonly cwd: string;
  readonly maximumPipeRead: number;
  descriptors(postprobe: boolean): readonly [number, number];
  stderr(): Promise<VoiceStderr>;
}
class VoiceStdout {
  private used = 0;
  private readonly bytes: Buffer;
  constructor(
    private readonly stream: Readable,
    private readonly allocation: number,
  ) {
    if (allocation !== 65536 || stream.readableHighWaterMark !== 65536) voiceUnavailable();
    this.bytes = Buffer.alloc(524288);
  }
  drain(): void {
    this.check();
    let chunk: unknown = this.stream.read();
    while (chunk !== null) {
      if (!Buffer.isBuffer(chunk)) voiceUnavailable();
      this.check(chunk.length);
      if (this.used + chunk.length > this.bytes.length) throw new VoiceRecordingError('invalid');
      chunk.copy(this.bytes, this.used);
      this.used += chunk.length;
      chunk = this.stream.read();
    }
  }
  text(): string {
    return this.bytes.subarray(0, this.used).toString('utf8');
  }
  private check(inflight = 0): void {
    if (
      this.bytes.length + 2 * this.stream.readableLength + 2 * inflight + 2 * this.allocation >
      1048576
    )
      throw new VoiceRecordingError('invalid');
  }
}
class LinuxVoiceChild implements VoiceNativeHandle {
  readonly result: Promise<string>;
  private readonly closed: Promise<void>;
  private resolveClose: (() => void) | undefined;
  private stopped: Promise<void> | undefined;
  private error: VoiceRecordingError | undefined;
  private exited = false;
  private finished = false;
  private stdout: VoiceStdout | undefined;
  constructor(
    private readonly child: ChildProcess,
    private readonly context: VoiceProcessContext,
    private readonly stderr: VoiceStderr,
  ) {
    this.closed = new Promise((resolve) => {
      this.resolveClose = resolve;
    });
    this.result = this.observe();
    this.result.catch(() => undefined);
  }
  stop(): Promise<void> {
    this.stopped ??= this.terminate();
    return this.stopped;
  }
  private observe(): Promise<string> {
    return new Promise((resolve, reject) => {
      this.child.once('error', () => {
        this.fail('unavailable');
      });
      this.child.once('exit', () => {
        this.exited = true;
      });
      this.child.once('close', (code, signal) => {
        void this.complete(code, signal).then(resolve, reject);
      });
      this.context.lifetime.signal.addEventListener('abort', this.cancel, { once: true });
      this.installStdout();
      if (this.context.lifetime.signal.aborted) this.cancel();
    });
  }
  private async complete(code: number | null, signal: NodeJS.Signals | null): Promise<string> {
    try {
      return await this.output(code, signal);
    } catch (error) {
      throw this.error ?? error;
    } finally {
      this.finished = true;
      this.context.lifetime.signal.removeEventListener('abort', this.cancel);
      this.resolveClose?.();
    }
  }
  private async output(code: number | null, signal: NodeJS.Signals | null): Promise<string> {
    if (!this.exited || code !== 0 || signal) this.error ??= new VoiceRecordingError('invalid');
    if (this.error) await this.stderr.cleanup();
    else await this.stderr.wait();
    if (this.error) throw this.error;
    return this.stdout?.text() ?? '';
  }
  private installStdout(): void {
    try {
      const stdout = this.child.stdout;
      if (!stdout) voiceUnavailable();
      this.stdout = new VoiceStdout(stdout, this.context.maximumPipeRead);
      stdout.on('readable', () => {
        try {
          this.stdout?.drain();
        } catch {
          this.fail('invalid');
        }
      });
      stdout.once('error', () => {
        this.fail('unavailable');
      });
    } catch {
      this.fail('unavailable');
    }
  }
  private readonly cancel = () => {
    const reason: unknown = this.context.lifetime.signal.reason;
    this.error ??=
      reason instanceof VoiceRecordingError ? reason : new VoiceRecordingError('cancelled');
    void this.stop().catch(() => {
      this.context.lifetime.quarantine();
    });
  };
  fail(reason: 'invalid' | 'unavailable'): void {
    this.error ??= new VoiceRecordingError(reason);
    void this.stop().catch(() => {
      this.context.lifetime.quarantine();
    });
  }
  private async terminate(): Promise<void> {
    if (this.finished) return;
    this.signal('SIGTERM');
    const timer = setTimeout(
      () => {
        this.signal('SIGKILL');
      },
      Math.max(0, Math.min(250, this.context.lifetime.remaining() - 1500)),
    );
    try {
      if (this.error) await this.stderr.cleanup();
      await this.closed;
    } catch (error) {
      this.context.lifetime.quarantine();
      await this.closed;
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  private signal(signal: NodeJS.Signals): void {
    // No process-group signaling after leader exit; external unit authority owns descendants.
    if (!this.exited && !this.finished) this.child.kill(signal);
  }
}
export class LinuxVoiceNativeProcess extends VoiceNativeProcess {
  private child: LinuxVoiceChild | undefined;
  private pair: VoiceStderr | undefined;
  private operation = 0;
  constructor(private readonly context: VoiceProcessContext) {
    super();
  }
  async prepare(): Promise<void> {
    this.context.lifetime.assertWork();
    if (this.child || this.pair || this.operation >= 3) voiceUnavailable();
    this.pair = await this.context.stderr();
    this.context.lifetime.assertWork();
  }
  start(request: VoiceNativeRequest): VoiceNativeHandle {
    this.context.lifetime.assertWork();
    this.validateRequest(request);
    const pair = this.pair;
    if (!pair) voiceUnavailable();
    const [source, output] = this.context.descriptors(this.operation === 2);
    const child = spawn(
      request.operation === 'probe' ? '/opt/native/bin/ffprobe' : '/opt/native/bin/ffmpeg',
      [...voiceNativeArguments(request)],
      {
        shell: false,
        detached: false,
        cwd: this.context.cwd,
        env: voiceNativeEnvironment,
        stdio: [
          'ignore',
          'pipe',
          pair.inherit(() => {
            this.child?.fail('invalid');
          }),
          this.context.leaseFd,
          source,
          output,
        ],
      },
    );
    const handle = new LinuxVoiceChild(child, this.context, pair);
    this.child = handle;
    child.once('spawn', () => {
      pair.spawned();
    });
    child.once('error', () => {
      pair.spawned();
    });
    this.operation++;
    return {
      result: handle.result,
      stop: this.ownedStop(handle),
    };
  }
  private ownedStop(handle: LinuxVoiceChild): () => Promise<void> {
    let stopped: Promise<void> | undefined;
    return () => {
      if (!stopped) {
        stopped = handle.stop().then(() => {
          if (this.child === handle) {
            this.child = undefined;
            this.pair = undefined;
          }
        });
        void stopped.catch(() => {
          this.context.lifetime.quarantine();
        });
      }
      return stopped;
    };
  }
  async stop(): Promise<void> {
    await this.child?.stop();
    await this.pair?.cleanup();
  }
  private validateRequest(request: VoiceNativeRequest): void {
    if (this.child || this.operation >= 3) voiceUnavailable();
    const expected = this.operation === 1 ? 'normalize' : 'probe';
    if (
      request.operation !== expected ||
      request.maximumBytes !== this.context.maximumBytes ||
      request.input !== '/proc/self/fd/4' ||
      request.output !== '/proc/self/fd/5'
    )
      voiceUnavailable();
  }
}

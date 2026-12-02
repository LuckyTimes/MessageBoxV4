import {
  VoiceRecordingError,
  assertVoiceBytes,
  voiceByteLimit,
  type NormalizedVoice,
  type VoiceNativeProcess,
  type VoiceProvider,
} from '../domain/voice-recording.js';
import {
  LinuxVoiceSlots,
  voiceUnavailable,
  type VoiceLifetime,
  type VoiceSlot,
} from './voice-native-slot.js';
import { LinuxVoiceFiles } from './voice-native-files.js';
import { LinuxVoiceNativeProcess } from './voice-native-process.js';

export interface VoiceJobInput {
  readonly bytes: Uint8Array;
  readonly provider: VoiceProvider;
  readonly signal: AbortSignal;
}
export interface VoiceJob {
  readonly process: VoiceNativeProcess;
  readonly signal: AbortSignal;
  readonly maximumBytes: number;
  assertWork(): void;
  quarantine(): void;
  prepare(): Promise<void>;
  read(): Promise<Uint8Array>;
  validateOutput(): Promise<void>;
}
export abstract class VoiceNativeJobs {
  abstract run(
    input: VoiceJobInput,
    work: (job: VoiceJob) => Promise<NormalizedVoice>,
  ): Promise<NormalizedVoice>;
}
export interface VoiceEmptyReceipt {
  readonly unitId: string;
  readonly generation: string;
  readonly cgroupInode: string;
  readonly observedAt: bigint;
  readonly nativePids: readonly number[];
}
export interface VoiceExecutionUnit {
  readonly unitId: string;
  readonly generation: string;
  readonly cgroupInode: string;
  readonly admittedAt: bigint;
  readonly maximumPipeRead: number;
  readonly nodeVersion: string;
  readonly guardReviewSha256: string;
  confirmNativeEmpty(): Promise<VoiceEmptyReceipt>;
}
export abstract class VoiceExecutionBinding {
  readonly hardAt?: bigint;
  abstract admit(
    lifetime: VoiceLifetime,
    budget: Readonly<{ provider: VoiceProvider; maximumBytes: number }>,
  ): Promise<VoiceExecutionUnit>;
}
export class VoiceDeadline implements VoiceLifetime {
  readonly hardAt: bigint;
  private readonly controller = new AbortController();
  readonly signal = this.controller.signal;
  private poisoned = false;
  private readonly useful: ReturnType<typeof setTimeout>;
  private readonly cancel: () => void;
  constructor(
    private readonly input: AbortSignal,
    supervisorHardAt?: bigint,
  ) {
    const hardAt = process.hrtime.bigint() + 30000000000n;
    this.hardAt =
      supervisorHardAt !== undefined && supervisorHardAt < hardAt ? supervisorHardAt : hardAt;
    this.cancel = () => {
      this.controller.abort(new VoiceRecordingError('cancelled'));
    };
    input.addEventListener('abort', this.cancel, { once: true });
    if (input.aborted) this.cancel();
    this.useful = setTimeout(
      () => {
        this.controller.abort(new VoiceRecordingError('timeout'));
      },
      Math.max(0, this.remaining() - 2000),
    );
  }
  get quarantined(): boolean {
    return this.poisoned;
  }
  quarantine(): void {
    this.poisoned = true;
  }
  remaining(): number {
    return Math.max(0, Number(this.hardAt - process.hrtime.bigint()) / 1000000);
  }
  assertWork(): void {
    if (this.remaining() <= 2000 && !this.signal.aborted)
      this.controller.abort(new VoiceRecordingError('timeout'));
    if (this.poisoned) voiceUnavailable();
    if (this.signal.aborted) {
      const reason: unknown = this.signal.reason;
      throw reason instanceof VoiceRecordingError ? reason : new VoiceRecordingError('cancelled');
    }
  }
  dispose(): void {
    clearTimeout(this.useful);
    this.input.removeEventListener('abort', this.cancel);
  }
}
interface OwnedJob {
  readonly deadline: VoiceDeadline;
  readonly files: LinuxVoiceFiles;
  unit?: VoiceExecutionUnit;
  slot?: VoiceSlot;
  slots?: LinuxVoiceSlots;
  process?: LinuxVoiceNativeProcess;
}
export class LinuxVoiceNativeJobs extends VoiceNativeJobs {
  private owned: OwnedJob | undefined;
  private pending: Promise<NormalizedVoice> | undefined;
  private poisoned = false;
  constructor(
    private readonly roots: Readonly<{ slots: string; input: string; output: string }>,
    private readonly binding?: VoiceExecutionBinding,
  ) {
    super();
  }
  async run(
    input: VoiceJobInput,
    work: (job: VoiceJob) => Promise<NormalizedVoice>,
  ): Promise<NormalizedVoice> {
    const deadline = new VoiceDeadline(input.signal, this.binding?.hardAt);
    if (this.owned || this.poisoned) {
      deadline.dispose();
      return voiceUnavailable();
    }
    const owned: OwnedJob = { deadline, files: new LinuxVoiceFiles(this.roots, deadline) };
    this.owned = owned;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hard = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        this.quarantine(owned);
        const reason: unknown = deadline.signal.reason;
        reject(reason instanceof VoiceRecordingError ? reason : new VoiceRecordingError('timeout'));
      }, deadline.remaining());
    });
    this.pending = this.execute(owned, input, work);
    try {
      const result = await Promise.race([this.pending, hard]);
      deadline.assertWork();
      return result;
    } catch (error) {
      throw error instanceof VoiceRecordingError ? error : new VoiceRecordingError('unavailable');
    } finally {
      clearTimeout(timer);
      deadline.dispose();
      if (!deadline.quarantined) {
        this.owned = undefined;
        this.pending = undefined;
      }
    }
  }
  private async execute(
    owned: OwnedJob,
    input: VoiceJobInput,
    work: (job: VoiceJob) => Promise<NormalizedVoice>,
  ): Promise<NormalizedVoice> {
    let failure: Error | undefined;
    let result: NormalizedVoice | undefined;
    try {
      owned.deadline.assertWork();
      assertVoiceBytes(input.bytes.byteLength, input.provider);
      const bytes = Uint8Array.from(input.bytes);
      if (!this.binding) voiceUnavailable();
      owned.unit = await this.binding.admit(owned.deadline, {
        provider: input.provider,
        maximumBytes: voiceByteLimit(input.provider),
      });
      this.validateUnit(owned.unit, owned.deadline);
      const slots = new LinuxVoiceSlots(this.roots.slots);
      // Keep the acquisition object alive even if an open/fstat/helper never completes.
      owned.slots = slots;
      owned.slot = await owned.slots.acquire(owned.deadline);
      owned.deadline.assertWork();
      await owned.files.create(bytes, input.provider);
      const job = this.context(owned, input.provider);
      result = await work(job);
      owned.deadline.assertWork();
    } catch (error) {
      failure = error instanceof Error ? error : new VoiceRecordingError('unavailable');
    }
    try {
      await this.finalize(owned);
    } catch (error) {
      failure ??= error instanceof Error ? error : new VoiceRecordingError('unavailable');
    }
    if (failure !== undefined) throw failure;
    if (!result) voiceUnavailable();
    return result;
  }
  private context(owned: OwnedJob, provider: VoiceProvider): VoiceJob {
    if (!owned.slot || !owned.unit) voiceUnavailable();
    const maximumBytes = voiceByteLimit(provider);
    const native = new LinuxVoiceNativeProcess({
      lifetime: owned.deadline,
      leaseFd: owned.slot.file.fd,
      maximumBytes,
      cwd: this.roots.input,
      maximumPipeRead: owned.unit.maximumPipeRead,
      descriptors: (postprobe) => owned.files.descriptors(postprobe),
      stderr: () => owned.files.stderr(),
    });
    owned.process = native;
    return {
      process: native,
      signal: owned.deadline.signal,
      maximumBytes,
      assertWork: () => {
        owned.deadline.assertWork();
      },
      quarantine: () => {
        this.quarantine(owned);
      },
      prepare: () => native.prepare(),
      read: () => owned.files.read(provider),
      validateOutput: () => owned.files.validateOutput(maximumBytes),
    };
  }
  private validateUnit(unit: VoiceExecutionUnit, deadline: VoiceDeadline): void {
    deadline.assertWork();
    if (
      !/^[a-f0-9]{64}$/.test(unit.unitId) ||
      !/^[a-f0-9]{32}$/.test(unit.generation) ||
      !/^[0-9]+:[0-9]+$/.test(unit.cgroupInode) ||
      !/^[a-f0-9]{64}$/.test(unit.guardReviewSha256)
    )
      voiceUnavailable();
    // Source-pinned default stdout allocation; stderr uses its separate fixed onread buffer.
    if (
      unit.nodeVersion !== process.version ||
      unit.nodeVersion !== 'v26.13.0' ||
      unit.maximumPipeRead <= 0 ||
      unit.maximumPipeRead !== 65536 ||
      unit.admittedAt > process.hrtime.bigint()
    )
      voiceUnavailable();
  }
  private async finalize(owned: OwnedJob): Promise<void> {
    try {
      await owned.process?.stop();
      if (owned.deadline.quarantined) voiceUnavailable();
      if (owned.unit) await this.confirmEmpty(owned);
      await owned.files.cleanup();
      if (owned.deadline.remaining() <= 0) voiceUnavailable();
      await owned.slot?.release();
    } catch (error) {
      this.quarantine(owned);
      throw error;
    }
  }
  private async confirmEmpty(owned: OwnedJob): Promise<void> {
    const unit = owned.unit;
    if (!unit) voiceUnavailable();
    const before = process.hrtime.bigint();
    const receipt = await unit.confirmNativeEmpty();
    if (
      receipt.unitId !== unit.unitId ||
      receipt.generation !== unit.generation ||
      receipt.cgroupInode !== unit.cgroupInode ||
      receipt.observedAt < before ||
      receipt.observedAt > process.hrtime.bigint() ||
      receipt.nativePids.length !== 0
    )
      voiceUnavailable();
  }
  private quarantine(owned: OwnedJob): void {
    this.poisoned = true;
    owned.deadline.quarantine();
  }
}

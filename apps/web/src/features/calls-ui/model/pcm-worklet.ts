import type { PcmInput, PcmOutput, PcmWorkletOptions } from './browser-call-audio';

declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof CallPcmProcessor): void;

class CallPcmProcessor extends AudioWorkletProcessor {
  private readonly playback: DataView<ArrayBuffer>[] = [];
  private readonly frameBytes: number;
  private captured: DataView<ArrayBuffer>;
  private available: number;
  private inputOffset = 0;
  private outputOffset = 0;
  private generation = 0;
  private capture = false;

  constructor({ processorOptions }: { processorOptions: PcmWorkletOptions }) {
    super();
    this.frameBytes = processorOptions.frameBytes;
    this.captured = new DataView(new ArrayBuffer(this.frameBytes));
    this.available = processorOptions.queueLimit;
    this.port.onmessage = ({ data }: MessageEvent<PcmInput>) => {
      if (data === 'captured') this.available += 1;
      else if (data instanceof ArrayBuffer) {
        this.playback.push(new DataView(data));
      } else {
        this.capture = data.capture;
        this.generation = data.generation;
        this.inputOffset = 0;
      }
    };
  }

  process(inputs: readonly Float32Array[][], outputs: readonly Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    const output = outputs[0]?.[0];
    if (this.capture && input) this.captureInput(input);
    if (output) this.renderOutput(output);
    return true;
  }

  private captureInput(input: Float32Array): void {
    for (const sample of input) {
      const clamped = Math.max(-1, Math.min(1, sample));
      this.captured.setInt16(
        this.inputOffset,
        Math.round(clamped * (clamped < 0 ? 32768 : 32767)),
        true,
      );
      this.inputOffset += 2;
      if (this.inputOffset === this.frameBytes) {
        this.inputOffset = 0;
        if (this.available > 0) this.sendFrame();
      }
    }
  }

  private sendFrame(): void {
    const { buffer } = this.captured;
    this.port.postMessage({ generation: this.generation, frame: buffer } satisfies PcmOutput, [
      buffer,
    ]);
    this.available -= 1;
    this.captured = new DataView(new ArrayBuffer(this.frameBytes));
  }

  private renderOutput(output: Float32Array): void {
    for (let index = 0; index < output.length; index += 1) {
      const frame = this.playback[0];
      if (!frame) return;
      output[index] = frame.getInt16(this.outputOffset, true) / 32768;
      this.outputOffset += 2;
      if (this.outputOffset === this.frameBytes) {
        this.outputOffset = 0;
        this.playback.shift();
        this.port.postMessage('played' satisfies PcmOutput);
      }
    }
  }
}

registerProcessor('messagebox-call-pcm', CallPcmProcessor);

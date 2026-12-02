import { constants } from 'node:fs';
import * as fs from 'node:fs/promises';
import { join, resolve } from 'node:path';
import * as slot from './voice-native-slot.js';
import { LinuxVoiceFiles } from './voice-native-files.js';
import { VoiceDeadline } from './voice-native-job.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('node:fs/promises', async (original) => ({
  ...(await original<typeof import('node:fs/promises')>()),
}));
import { BoundedVoiceNormalizer, voiceNativeArguments } from './voice-recording-adapter.js';
import { VoiceNativeJobs, type VoiceJobInput } from './voice-native-job.js';
import {
  VoiceNativeProcess,
  VoiceRecordingError,
  assertVoiceBytes,
  type VoiceNativeRequest,
  type VoiceProvider,
  voiceByteLimit,
  type NormalizedVoice,
} from '../domain/voice-recording.js';

class ControlledProcess extends VoiceNativeProcess {
  readonly calls: VoiceNativeRequest[] = [];
  stopped = 0;
  format = 'ogg';
  duration = '1';
  streams = [{ codec_type: 'audio', codec_name: 'opus' }];
  failure = false;
  raw: string | undefined;
  start(request: VoiceNativeRequest) {
    this.calls.push(request);
    return {
      result: this.failure
        ? Promise.reject(new VoiceRecordingError('invalid'))
        : Promise.resolve(
            this.raw ??
              JSON.stringify({
                streams: this.streams,
                format: { format_name: this.format, duration: this.duration },
              }),
          ),
      stop: () => {
        this.stopped++;
        return Promise.resolve();
      },
    };
  }
}
class ControlledJobs extends VoiceNativeJobs {
  readonly process = new ControlledProcess();
  cleaned = false;
  quarantined = false;
  output = Buffer.from('OggS controlled bytes, not real encoded media');
  async run(
    input: VoiceJobInput,
    work: Parameters<VoiceNativeJobs['run']>[1],
  ): Promise<NormalizedVoice> {
    assertVoiceBytes(input.bytes.byteLength, input.provider);
    const assertWork = () => {
      if (input.signal.aborted) throw new VoiceRecordingError('cancelled');
    };
    assertWork();
    try {
      return await work({
        process: this.process,
        signal: input.signal,
        maximumBytes: input.provider === 'whatsapp' ? 16777216 : 20971520,
        assertWork,
        quarantine: () => {
          this.quarantined = true;
        },
        prepare: () => Promise.resolve(),
        read: () => {
          assertVoiceBytes(this.output.length, input.provider);
          return Promise.resolve(this.output);
        },
        validateOutput: () => Promise.resolve(),
      });
    } finally {
      this.cleaned = true;
    }
  }
}
function fixture() {
  const jobs = new ControlledJobs(),
    controller = new AbortController();
  return {
    jobs,
    process: jobs.process,
    controller,
    normalizer: new BoundedVoiceNormalizer(jobs),
    input: {
      bytes: Buffer.from('controlled input'),
      provider: 'telegram' as const,
      signal: controller.signal,
    },
  };
}
describe('MB4-060 job-scoped adapter orchestration; no native execution', () => {
  it('preprobes, normalizes and postprobes through one owned job', async () => {
    const f = fixture();
    const result = await f.normalizer.normalize(f.input);
    expect(result).toMatchObject({ kind: 'voice', mime: 'audio/ogg', durationSeconds: 1 });
    expect(f.process.calls.map((request) => request.operation)).toEqual([
      'probe',
      'normalize',
      'probe',
    ]);
    expect(f.process.stopped).toBe(3);
    expect(f.jobs.cleaned).toBe(true);
  });
  it('rejects cancellation before creating a process', async () => {
    const f = fixture();
    f.controller.abort();
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'cancelled' });
    expect(f.process.calls).toEqual([]);
  });
  it('cleans a failed operation and allows the next logical job', async () => {
    const f = fixture();
    f.process.failure = true;
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.jobs.cleaned).toBe(true);
    f.process.failure = false;
    await expect(f.normalizer.normalize(f.input)).resolves.toMatchObject({ kind: 'voice' });
  });
  it.each(['video', 'subtitle'])('rejects a %s stream before conversion', async (type) => {
    const f = fixture();
    f.process.streams = [{ codec_type: type, codec_name: 'opus' }];
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.process.calls).toHaveLength(1);
  });
  it('rejects multiple streams before conversion', async () => {
    const f = fixture();
    f.process.streams.push({ codec_type: 'audio', codec_name: 'opus' });
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.process.calls).toHaveLength(1);
  });
  it.each([
    { label: 'empty', raw: '' },
    { label: 'shape', raw: '{}' },
    { label: 'text', raw: 'not-json' },
    { label: 'oversized', raw: 'x'.repeat(1048577) },
  ])('rejects $label probe', async ({ raw }) => {
    const f = fixture();
    f.process.raw = raw;
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.process.stopped).toBe(1);
  });
  it('rejects oversized WhatsApp output', async () => {
    const f = fixture();
    f.jobs.output = Buffer.alloc(16777217);
    await expect(
      f.normalizer.normalize({ ...f.input, provider: 'whatsapp' }),
    ).rejects.toMatchObject({ reason: 'invalid' });
  });
  it('constructs fixed file-only 32k Opus arguments', () => {
    const args = voiceNativeArguments({
      operation: 'normalize',
      input: '/proc/self/fd/4',
      output: '/proc/self/fd/5',
      maximumBytes: 20971520,
    });
    expect(args).toContain('libopus');
    expect(args).toContain('32k');
    expect(args).toContain('file');
    expect(args).toContain('20971521');
    expect(args).not.toContain('http');
    expect(args).not.toContain('/bin/sh');
  });
});

const filesystemRoots: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    filesystemRoots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })),
  );
});
async function filesFixture(provider: VoiceProvider = 'telegram') {
  const evidence = resolve(
    '.cache/messagebox-v4/MB4-060/native-transport-r4-20261116/r3/filesystem',
  );
  await fs.mkdir(evidence, { recursive: true });
  const root = await fs.mkdtemp(join(evidence, 'private-'));
  await fs.chmod(root, 0o700);
  filesystemRoots.push(root);
  // Only root/mount admission is simulated; leaf and inode operations remain real.
  const rootGate = vi.spyOn(slot, 'voiceRoot');
  const lifetime = new VoiceDeadline(new AbortController().signal);
  const input = join(root, 'input'),
    output = join(root, 'output');
  await fs.mkdir(input, { mode: 0o700 });
  await fs.mkdir(output, { mode: 0o700 });
  const actualFs = await fs.statfs(root);
  const mounts = new Map<string, boolean>();
  vi.spyOn(fs, 'statfs').mockImplementation((path) => {
    const isOutput = mounts.get(String(path));
    return Promise.resolve(
      Object.assign(actualFs, {
        type: 0x01021994,
        bsize: 4096,
        frsize: 4096,
        blocks: isOutput ? voiceByteLimit(provider) / 4096 + 1 : 8192,
      }),
    );
  });
  rootGate.mockImplementation(async (path, owners) => {
    const handle = owners.retain(
      await fs.open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW),
    );
    const identity = await handle.stat();
    slot.voicePrivate(identity, true);
    vi.spyOn(handle, 'stat').mockResolvedValue(
      Object.assign(identity, { dev: path === output ? 102 : 101 }),
    );
    mounts.set(slot.voiceAnchor(handle), path === output);
    return handle;
  });
  const files = new LinuxVoiceFiles({ input, output }, lifetime);
  await files.create(Buffer.from('synthetic input'), provider);
  const [name] = await fs.readdir(input),
    [outputName] = await fs.readdir(output);
  if (!name || !outputName) throw new Error('Missing own directory');
  const directory = join(input, name);
  return {
    root: input,
    outputRoot: output,
    files,
    lifetime,
    source: join(directory, 'input'),
    output: join(output, outputName, 'output'),
  };
}
describe('actual private inode/read/cleanup on project-backed filesystem; no native/socket', () => {
  it('reads bounded output and removes exactly its private directory', async () => {
    const f = await filesFixture();
    await fs.writeFile(f.output, Buffer.from('OggS actual filesystem synthetic bytes'));
    await expect(f.files.read('telegram')).resolves.toEqual(
      Buffer.from('OggS actual filesystem synthetic bytes'),
    );
    await f.files.cleanup();
    expect(await fs.readdir(f.root)).toEqual([]);
    expect(await fs.readdir(f.outputRoot)).toEqual([]);
    f.lifetime.dispose();
  });
  it('rejects stale empty output created before normalization', async () => {
    const f = await filesFixture();
    await expect(f.files.read('telegram')).rejects.toMatchObject({ reason: 'invalid' });
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('rejects provider+1 before allocating a result buffer', async () => {
    const f = await filesFixture('whatsapp');
    await fs.truncate(f.output, 16777217);
    await expect(f.files.read('whatsapp')).rejects.toMatchObject({ reason: 'invalid' });
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('preserves a foreign inode and original input on cleanup mismatch', async () => {
    const f = await filesFixture(),
      original = f.output + '.original';
    await fs.rename(f.output, original);
    await fs.writeFile(f.output, 'foreign');
    await expect(f.files.cleanup()).rejects.toMatchObject({ reason: 'unavailable' });
    expect(await fs.readFile(f.output, 'utf8')).toBe('foreign');
    expect(await fs.readFile(f.source, 'utf8')).toBe('synthetic input');
    await fs.unlink(f.output);
    await fs.rename(original, f.output);
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('rejects a symlink without touching its target', async () => {
    const f = await filesFixture(),
      original = f.output + '.original';
    await fs.rename(f.output, original);
    await fs.symlink(f.source, f.output);
    await expect(f.files.read('telegram')).rejects.toMatchObject({ reason: 'unavailable' });
    await expect(f.files.cleanup()).rejects.toMatchObject({ reason: 'unavailable' });
    expect(await fs.readFile(f.source, 'utf8')).toBe('synthetic input');
    await fs.unlink(f.output);
    await fs.rename(original, f.output);
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('rejects a hardlink and preserves both names until the owner repairs it', async () => {
    const f = await filesFixture(),
      other = f.source + '.link';
    await fs.link(f.source, other);
    await expect(f.files.cleanup()).rejects.toMatchObject({ reason: 'unavailable' });
    expect(await fs.readFile(other, 'utf8')).toBe('synthetic input');
    await fs.unlink(other);
    await f.files.cleanup();
    f.lifetime.dispose();
  });
});

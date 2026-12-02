import { constants, type StatsFs } from 'node:fs';
import * as fs from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('node:fs/promises', async (original) => ({
  ...(await original<typeof import('node:fs/promises')>()),
}));
import { LinuxVoiceFiles } from './voice-native-files.js';
import { VoiceDeadline } from './voice-native-job.js';
import * as slot from './voice-native-slot.js';
import type { VoiceProvider } from '../domain/voice-recording.js';

interface FixtureOptions {
  readonly provider?: VoiceProvider;
  readonly unit?: number;
  readonly alias?: boolean;
  readonly sameDevice?: boolean;
  readonly inputMount?: Partial<StatsFs>;
  readonly outputMount?: Partial<StatsFs>;
  readonly identity?: Readonly<{ dev?: number; ino?: number }>;
}
const pairs = vi.hoisted(() => ({
  connect: vi.fn(() => Promise.resolve()),
  validate: vi.fn(() => Promise.resolve()),
  cleanup: vi.fn(() => Promise.resolve()),
}));
vi.mock('./voice-native-stderr.js', () => ({
  VoiceStderrPair: class {
    connect = pairs.connect;
    validateCleanup = pairs.validate;
    cleanup = pairs.cleanup;
  },
}));
const cleanupRoots: string[] = [],
  handles: fs.FileHandle[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(handles.splice(0).map((file) => file.close()));
  await Promise.all(
    cleanupRoots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })),
  );
});
async function fixture(options: FixtureOptions = {}) {
  const evidence = resolve(
    '.cache/messagebox-v4/MB4-060/native-transport-r4-20261116/r3/files-tests',
  );
  await fs.mkdir(evidence, { recursive: true });
  const root = await fs.mkdtemp(join(evidence, 'case-'));
  cleanupRoots.push(root);
  const paths = {
    input: join(root, 'input'),
    output: join(root, options.alias ? 'input' : 'output'),
  };
  await fs.mkdir(paths.input, { mode: 0o700 });
  if (!options.alias) await fs.mkdir(paths.output, { mode: 0o700 });
  const actualMount = await fs.statfs(root),
    actualOpen = fs.open;
  vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
    const file = await actualOpen(...args);
    handles.push(file);
    return file;
  });
  const mounts = new Map<string, boolean>();
  vi.spyOn(slot, 'voiceRoot').mockImplementation(async (path, owners) => {
    const file = owners.retain(
      await fs.open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW),
    );
    const identity = await file.stat(),
      isOutput = path === paths.output;
    slot.voicePrivate(identity, true);
    Object.assign(identity, { dev: isOutput && !options.sameDevice ? 102 : 101 }, options.identity);
    vi.spyOn(file, 'stat').mockResolvedValue(identity);
    mounts.set(slot.voiceAnchor(file), isOutput);
    return file;
  });
  const provider = options.provider ?? 'telegram',
    maximum = provider === 'whatsapp' ? 16777216 : 20971520;
  const unit = options.unit ?? 4096;
  const mount = vi.spyOn(fs, 'statfs').mockImplementation((path) => {
    const output = mounts.get(String(path));
    return Promise.resolve(
      Object.assign(actualMount, {
        type: 0x01021994,
        bsize: unit,
        frsize: unit,
        blocks: output ? Math.ceil((maximum + 1) / unit) : Math.floor(33554432 / unit),
        ...(output ? options.outputMount : options.inputMount),
      }),
    );
  });
  const lifetime = new VoiceDeadline(new AbortController().signal);
  const files = new LinuxVoiceFiles(paths, lifetime);
  return { root, paths, files, lifetime, provider, maximum, unit, mount };
}
async function created(options: FixtureOptions = {}) {
  const f = await fixture(options);
  await f.files.create(Buffer.from('synthetic input'), f.provider);
  const [input] = await fs.readdir(f.paths.input),
    [output] = await fs.readdir(f.paths.output);
  if (!input || !output) throw new Error('Missing own directories');
  return {
    ...f,
    input: join(f.paths.input, input, 'input'),
    output: join(f.paths.output, output, 'output'),
  };
}
describe('separate-root guards with simulated mount admission, real project-backed leaf IO', () => {
  it('uses held-FD statfs and keeps private output under its separate root', async () => {
    const f = await created();
    await fs.writeFile(f.output, 'OggS actual output');
    await expect(f.files.read(f.provider)).resolves.toEqual(Buffer.from('OggS actual output'));
    expect(f.mount).toHaveBeenCalledTimes(2);
    expect(f.mount).toHaveBeenCalledWith(expect.stringMatching(/^\/proc\/self\/fd\/\d+$/));
    expect(await fs.readFile(f.input, 'utf8')).toBe('synthetic input');
    await f.files.cleanup();
    expect(await fs.readdir(f.paths.input)).toEqual([]);
    expect(await fs.readdir(f.paths.output)).toEqual([]);
    f.lifetime.dispose();
  });
  it.each([
    { label: 'same root alias', options: { alias: true } },
    { label: 'same device subdirectories', options: { sameDevice: true } },
    { label: 'input non-tmpfs', options: { inputMount: { type: 0xef53 } } },
    { label: 'output non-tmpfs', options: { outputMount: { type: 0xef53 } } },
    { label: 'unknown capacity', options: { outputMount: { blocks: NaN } } },
    { label: 'zero capacity', options: { inputMount: { blocks: 0 } } },
    { label: 'negative capacity', options: { outputMount: { blocks: -1 } } },
    { label: 'unsafe count', options: { outputMount: { blocks: Number.MAX_SAFE_INTEGER + 1 } } },
    { label: 'overflow product', options: { outputMount: { blocks: Number.MAX_SAFE_INTEGER } } },
    { label: 'input oversized quota', options: { inputMount: { blocks: 8193 } } },
    { label: 'output oversized quota', options: { outputMount: { blocks: 5122 } } },
    { label: 'fractional unit', options: { outputMount: { frsize: 4096.5 } } },
    { label: 'inconsistent unit', options: { outputMount: { frsize: 8192 } } },
    { label: 'unverified non-power-of-two', options: { unit: 6144 } },
    { label: 'unsafe device', options: { identity: { dev: Number.MAX_SAFE_INTEGER + 1 } } },
    { label: 'unsafe inode', options: { identity: { ino: Number.MAX_SAFE_INTEGER + 1 } } },
  ])('fails closed for $label before private input creation', async ({ options }) => {
    const f = await fixture(options);
    await expect(f.files.create(Buffer.from('synthetic'), f.provider)).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(await fs.readdir(f.paths.input)).toEqual([]);
    expect(await fs.readdir(f.paths.output)).toEqual([]);
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it.each(['whatsapp', 'telegram'] as const)(
    'accepts exact %s logical ceiling and rejects overflow byte',
    async (provider) => {
      const f = await created({ provider });
      await fs.truncate(f.output, f.maximum);
      await expect(f.files.validateOutput(f.maximum)).resolves.toBeUndefined();
      await fs.truncate(f.output, f.maximum + 1);
      await expect(f.files.validateOutput(f.maximum)).rejects.toMatchObject({ reason: 'invalid' });
      await f.files.cleanup();
      f.lifetime.dispose();
    },
  );
  it('rounds allocated blocks with verified8192-byte unit, not a hardcoded4096', async () => {
    const f = await created({ provider: 'whatsapp', unit: 8192 });
    await fs.writeFile(f.output, 'OggS');
    const file = handles.find((handle) => handle.fd === f.files.descriptors(false)[1]);
    if (!file) throw new Error('Missing owned output descriptor');
    const actual = await file.stat(),
      bound = Math.ceil((f.maximum + 1) / f.unit) * f.unit;
    const stat = vi
      .spyOn(file, 'stat')
      .mockResolvedValue(Object.assign(actual, { blocks: bound / 512 }));
    await expect(f.files.validateOutput(f.maximum)).resolves.toBeUndefined();
    stat.mockResolvedValue(Object.assign(actual, { blocks: bound / 512 + 1 }));
    await expect(f.files.validateOutput(f.maximum)).rejects.toMatchObject({ reason: 'invalid' });
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('rejects a higher caller ceiling after WhatsApp root admission', async () => {
    const f = await created({ provider: 'whatsapp' });
    await expect(f.files.read('telegram')).rejects.toMatchObject({ reason: 'unavailable' });
    await expect(f.files.validateOutput(20971520)).rejects.toMatchObject({ reason: 'unavailable' });
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('keeps both roots and first directory owned on partial second directory creation', async () => {
    const f = await fixture(),
      original = fs.mkdtemp;
    vi.spyOn(fs, 'mkdtemp')
      .mockImplementationOnce((prefix) => original(prefix))
      .mockRejectedValueOnce(new Error('second directory failed'));
    await expect(f.files.create(Buffer.from('synthetic'), f.provider)).rejects.toThrow(
      'second directory failed',
    );
    await expect(f.files.cleanup()).rejects.toMatchObject({ reason: 'unavailable' });
    expect((await fs.readdir(f.paths.input)).length).toBe(1);
    expect(await fs.readdir(f.paths.output)).toEqual([]);
    expect(handles.length).toBe(3);
    f.lifetime.dispose();
  });
  it('preflights both roots before deleting input on replaced output inode', async () => {
    const f = await created(),
      saved = f.output + '.original';
    await fs.rename(f.output, saved);
    await fs.writeFile(f.output, 'foreign');
    await expect(f.files.cleanup()).rejects.toMatchObject({ reason: 'unavailable' });
    expect(await fs.readFile(f.input, 'utf8')).toBe('synthetic input');
    expect(await fs.readFile(f.output, 'utf8')).toBe('foreign');
    await fs.unlink(f.output);
    await fs.rename(saved, f.output);
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('preflights socket identity before deleting any input or output', async () => {
    const f = await created();
    await f.files.stderr();
    pairs.validate.mockRejectedValueOnce(new Error('unknown socket inode'));
    await expect(f.files.cleanup()).rejects.toThrow('unknown socket inode');
    expect(await fs.readFile(f.input, 'utf8')).toBe('synthetic input');
    expect(await fs.readFile(f.output)).toEqual(Buffer.alloc(0));
    expect(pairs.cleanup).not.toHaveBeenCalled();
    await f.files.cleanup();
    f.lifetime.dispose();
  });
  it('retains descriptors when exact directory cleanup fails after owned unlinks', async () => {
    const f = await created(),
      close = vi.spyOn(handles[0] ?? (await fs.open(f.paths.input, 'r')), 'close');
    vi.spyOn(fs, 'rmdir').mockRejectedValue(new Error('directory cleanup failed'));
    await expect(f.files.cleanup()).rejects.toThrow('directory cleanup failed');
    expect(close).not.toHaveBeenCalled();
    f.lifetime.dispose();
  });
});

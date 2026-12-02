import { constants, type Stats, type StatsFs } from 'node:fs';
import { mkdtemp, open, lstat, unlink, rmdir, statfs, type FileHandle } from 'node:fs/promises';
import {
  VoiceRecordingError,
  assertVoiceBytes,
  voiceByteLimit,
  type VoiceProvider,
} from '../domain/voice-recording.js';
import {
  VoiceDescriptors,
  voiceAnchor,
  voiceCleanup,
  voiceIdentity,
  voicePrivate,
  voiceRoot,
  voiceUnavailable,
  type VoiceLifetime,
} from './voice-native-slot.js';
import { VoiceStderrPair } from './voice-native-stderr.js';

export interface VoiceFileRoots {
  readonly input: string;
  readonly output: string;
}
interface PrivateLeaf {
  readonly path: string;
  readonly file: FileHandle;
  readonly identity: Stats;
}
interface PrivateDirectory {
  path?: string;
  file?: FileHandle;
  identity?: Stats;
}
interface PrivateRoot {
  readonly file: FileHandle;
  readonly identity: Stats;
}
export class LinuxVoiceFiles {
  private readonly owners = new VoiceDescriptors();
  private readonly roots: PrivateRoot[] = [];
  private readonly directories: PrivateDirectory[] = [];
  private readonly stderrPairs: VoiceStderrPair[] = [];
  private source: PrivateLeaf | undefined;
  private output: PrivateLeaf | undefined;
  private created = false;
  private uncertain = false;
  private maximum = 0;
  private outputBudget = 0;
  constructor(
    private readonly paths: VoiceFileRoots,
    private readonly lifetime: VoiceLifetime,
  ) {}
  async create(bytes: Uint8Array, provider: VoiceProvider): Promise<void> {
    if (this.created) voiceUnavailable();
    this.created = true;
    this.lifetime.assertWork();
    assertVoiceBytes(bytes.byteLength, provider);
    this.maximum = voiceByteLimit(provider);
    const input = await this.root(this.paths.input, 33554432, false);
    const output = await this.root(this.paths.output, this.maximum + 1, true);
    if (input.identity.dev === output.identity.dev) voiceUnavailable();
    this.uncertain = true;
    const inputDirectory = await this.directory(input.file);
    const outputDirectory = await this.directory(output.file);
    this.source = await this.leaf(inputDirectory, 'input');
    this.output = await this.leaf(outputDirectory, 'output');
    this.uncertain = false;
    this.lifetime.assertWork();
    await this.source.file.writeFile(bytes);
    this.lifetime.assertWork();
    await this.validate(this.source);
  }
  async stderr(): Promise<VoiceStderrPair> {
    this.lifetime.assertWork();
    const directory = this.directories[0]?.file;
    if (!directory || this.stderrPairs.length >= 3) voiceUnavailable();
    const pair = new VoiceStderrPair(
      voiceAnchor(directory) + '/stderr-' + String(this.stderrPairs.length),
      this.lifetime,
    );
    this.stderrPairs.push(pair);
    await pair.connect();
    return pair;
  }
  descriptors(postprobe: boolean): readonly [number, number] {
    const source = postprobe ? this.output : this.source;
    if (!source || !this.output) voiceUnavailable();
    return [source.file.fd, this.output.file.fd];
  }
  async read(provider: VoiceProvider): Promise<Uint8Array> {
    this.lifetime.assertWork();
    if (!this.output || voiceByteLimit(provider) !== this.maximum) voiceUnavailable();
    const before = await this.validate(this.output);
    this.boundOutput(before);
    const bytes = Buffer.alloc(before.size);
    let offset = 0;
    while (offset < bytes.length) {
      this.lifetime.assertWork();
      const read = await this.output.file.read(
        bytes,
        offset,
        Math.min(65536, bytes.length - offset),
        offset,
      );
      if (read.bytesRead === 0) throw new VoiceRecordingError('invalid');
      offset += read.bytesRead;
    }
    const after = await this.validate(this.output);
    this.boundOutput(after);
    if (
      after.size !== before.size ||
      after.mtimeMs !== before.mtimeMs ||
      after.ctimeMs !== before.ctimeMs
    )
      throw new VoiceRecordingError('invalid');
    if (bytes.subarray(0, 4).toString() !== 'OggS') throw new VoiceRecordingError('invalid');
    this.lifetime.assertWork();
    return bytes;
  }
  async validateOutput(maximum: number): Promise<void> {
    this.lifetime.assertWork();
    if (!this.output || maximum !== this.maximum) voiceUnavailable();
    this.boundOutput(await this.validate(this.output));
  }
  async cleanup(): Promise<void> {
    voiceCleanup(this.lifetime);
    if (this.uncertain) voiceUnavailable();
    await this.preflight();
    for (const pair of this.stderrPairs) await pair.cleanup();
    await this.removeLeaf(this.source);
    await this.removeLeaf(this.output);
    for (const directory of this.directories) {
      voiceCleanup(this.lifetime);
      if (!directory.path || !directory.identity) voiceUnavailable();
      voiceIdentity(await lstat(directory.path), directory.identity);
      await rmdir(directory.path);
    }
    await this.owners.closeAll(this.lifetime);
  }
  private async root(path: string, maximum: number, rounded: boolean): Promise<PrivateRoot> {
    this.lifetime.assertWork();
    const file = await voiceRoot(path, this.owners);
    const identity = await file.stat();
    voiceIdentity(identity, identity);
    voicePrivate(identity, true);
    const root = { file, identity };
    this.roots.push(root);
    const fs = await statfs(voiceAnchor(file));
    const budget = voiceMountBudget(fs, maximum, rounded);
    if (rounded) this.outputBudget = budget;
    this.lifetime.assertWork();
    return root;
  }
  private async directory(root: FileHandle): Promise<PrivateDirectory> {
    this.lifetime.assertWork();
    const directory: PrivateDirectory = {};
    this.directories.push(directory);
    directory.path = await mkdtemp(voiceAnchor(root) + '/voice-');
    directory.identity = await lstat(directory.path);
    voicePrivate(directory.identity, true);
    directory.file = this.owners.retain(
      await open(directory.path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW),
    );
    voiceIdentity(await directory.file.stat(), directory.identity);
    return directory;
  }
  private async leaf(directory: PrivateDirectory, name: string): Promise<PrivateLeaf> {
    this.lifetime.assertWork();
    if (!directory.file || !directory.identity) voiceUnavailable();
    const path = voiceAnchor(directory.file) + '/' + name;
    const file = this.owners.retain(
      await open(
        path,
        constants.O_RDWR | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
        0o600,
      ),
    );
    const identity = await file.stat();
    const leaf = { path, file, identity };
    if (name === 'input') this.source = leaf;
    else this.output = leaf;
    voicePrivate(identity, false);
    voiceIdentity(await lstat(path), identity);
    if (identity.dev !== directory.identity.dev) voiceUnavailable();
    return leaf;
  }
  private async validate(leaf: PrivateLeaf): Promise<Stats> {
    const actual = await leaf.file.stat();
    voicePrivate(actual, false);
    voiceIdentity(actual, leaf.identity);
    voiceIdentity(await lstat(leaf.path), leaf.identity);
    return actual;
  }
  private async preflight(): Promise<void> {
    for (const root of this.roots) {
      const actual = await root.file.stat();
      voicePrivate(actual, true);
      voiceIdentity(actual, root.identity);
    }
    for (const directory of this.directories) {
      if (!directory.path || !directory.file || !directory.identity) voiceUnavailable();
      voicePrivate(await directory.file.stat(), true);
      voiceIdentity(await directory.file.stat(), directory.identity);
      voiceIdentity(await lstat(directory.path), directory.identity);
    }
    if (this.source) await this.validate(this.source);
    if (this.output) await this.validate(this.output);
    for (const pair of this.stderrPairs) await pair.validateCleanup();
    voiceCleanup(this.lifetime);
  }
  private boundOutput(stat: Stats): void {
    if (!Number.isSafeInteger(stat.size) || stat.size <= 0 || stat.size > this.maximum)
      throw new VoiceRecordingError('invalid');
    if (!Number.isSafeInteger(stat.blocks) || stat.blocks < 0) voiceUnavailable();
    const allocated = stat.blocks * 512;
    if (!Number.isSafeInteger(allocated) || allocated > this.outputBudget)
      throw new VoiceRecordingError('invalid');
  }
  private async removeLeaf(leaf: PrivateLeaf | undefined): Promise<void> {
    if (!leaf) return;
    voiceCleanup(this.lifetime);
    await this.validate(leaf);
    voiceCleanup(this.lifetime);
    await unlink(leaf.path);
  }
}
function voiceAllocationUnit(fs: StatsFs): number {
  if (fs.type !== 0x01021994) voiceUnavailable();
  if (![fs.bsize, fs.frsize, fs.blocks].every((n) => Number.isSafeInteger(n) && n > 0))
    voiceUnavailable();
  const unit = fs.frsize;
  if (unit !== fs.bsize || unit < 512 || unit > 65536 || !Number.isInteger(Math.log2(unit)))
    voiceUnavailable();
  return unit;
}
function voiceMountBudget(fs: StatsFs, maximum: number, rounded: boolean): number {
  const unit = voiceAllocationUnit(fs);
  const capacity = fs.blocks * unit;
  if (!Number.isSafeInteger(capacity) || capacity <= 0) voiceUnavailable();
  const budget = rounded ? Math.ceil(maximum / unit) * unit : maximum;
  if (!Number.isSafeInteger(budget) || capacity > budget) voiceUnavailable();
  return budget;
}

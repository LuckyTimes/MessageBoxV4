import { lstat, readdir, readFile, statfs } from 'node:fs/promises';
import process from 'node:process';
import { VoiceExecutionBinding, type VoiceExecutionUnit } from './voice-native-job.js';
import { voiceUnavailable, type VoiceLifetime } from './voice-native-slot.js';

const cgroupRoot = '/sys/fs/cgroup';

interface SupervisedVoiceUnit {
  readonly unitId: string;
  readonly generation: string;
  readonly guardReviewSha256: string;
  readonly hardAt: bigint;
}

/** Single-use binding for the PID 1 worker of a separately admitted job container. */
export class LinuxVoiceExecutionBinding extends VoiceExecutionBinding {
  override readonly hardAt: bigint;
  private claimed = false;

  constructor(private readonly supervisor: SupervisedVoiceUnit) {
    super();
    this.hardAt = supervisor.hardAt;
  }

  async admit(lifetime: VoiceLifetime): Promise<VoiceExecutionUnit> {
    lifetime.assertWork();
    if (
      this.claimed ||
      lifetime.hardAt > this.hardAt ||
      process.pid !== 1 ||
      process.version !== 'v26.13.0' ||
      !/^[a-f0-9]{64}$/.test(this.supervisor.unitId) ||
      !/^[a-f0-9]{32}$/.test(this.supervisor.generation) ||
      !/^[a-f0-9]{64}$/.test(this.supervisor.guardReviewSha256)
    )
      voiceUnavailable();

    this.claimed = true;
    await assertReadOnlyNamespace();
    const initial = await observeWorkerOnly();
    lifetime.assertWork();
    const identity = {
      unitId: this.supervisor.unitId,
      generation: this.supervisor.generation,
      cgroupInode: initial.cgroupInode,
    };
    return {
      ...identity,
      guardReviewSha256: this.supervisor.guardReviewSha256,
      admittedAt: initial.observedAt,
      maximumPipeRead: 65536,
      nodeVersion: process.version,
      confirmNativeEmpty: async () => {
        if (lifetime.quarantined || lifetime.remaining() <= 0) voiceUnavailable();
        const current = await observeWorkerOnly();
        if (current.cgroupInode !== identity.cgroupInode || lifetime.remaining() <= 0)
          voiceUnavailable();
        return { ...identity, observedAt: current.observedAt, nativePids: [] };
      },
    };
  }
}

async function assertReadOnlyNamespace(): Promise<void> {
  const [membership, mounts, proc] = await Promise.all([
    readFile('/proc/self/cgroup', 'utf8'),
    readFile('/proc/self/mountinfo', 'utf8'),
    statfs('/proc'),
  ]);
  const cgroupMounts = mounts
    .split('\n')
    .map((line) => line.split(' '))
    .filter((row) => row[4] === cgroupRoot);
  const mount = cgroupMounts[0];
  if (
    membership !== '0::/\n' ||
    proc.type !== 0x9fa0 ||
    cgroupMounts.length !== 1 ||
    mount?.[3] !== '/' ||
    !mount[5]?.split(',').includes('ro') ||
    mount[mount.indexOf('-') + 1] !== 'cgroup2'
  )
    voiceUnavailable();
}

async function observeWorkerOnly(): Promise<{
  cgroupInode: string;
  observedAt: bigint;
}> {
  const before = await readCgroupIdentity();
  const [procs, stats, namespaceEntries] = await Promise.all([
    readFile(cgroupRoot + '/cgroup.procs', 'utf8'),
    readFile(cgroupRoot + '/cgroup.stat', 'utf8'),
    readdir('/proc'),
  ]);
  const after = await readCgroupIdentity();
  // The private procfs also exposes unreaped processes that cgroup.procs omits.
  if (
    before !== after ||
    procs !== '1\n' ||
    !stats.split('\n').includes('nr_descendants 0') ||
    !stats.split('\n').includes('nr_dying_descendants 0') ||
    namespaceEntries.some((entry) => /^\d+$/.test(entry) && entry !== '1') ||
    !namespaceEntries.includes('1')
  )
    voiceUnavailable();
  return { cgroupInode: after, observedAt: process.hrtime.bigint() };
}

async function readCgroupIdentity(): Promise<string> {
  const [stat, fs] = await Promise.all([lstat(cgroupRoot, { bigint: true }), statfs(cgroupRoot)]);
  if (fs.type !== 0x63677270 || !stat.isDirectory() || stat.ino <= 0n) voiceUnavailable();
  return String(stat.dev) + ':' + String(stat.ino);
}

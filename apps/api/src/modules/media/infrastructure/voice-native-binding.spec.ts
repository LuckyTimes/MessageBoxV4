import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LinuxVoiceExecutionBinding } from './voice-native-binding.js';
import { LinuxVoiceNativeJobs, VoiceDeadline } from './voice-native-job.js';

const kernel = vi.hoisted(() => ({
  procs: '1\n',
  members: ['1', 'self', 'thread-self'],
  inode: 7n,
  mountMode: 'ro',
  descendants: 'nr_descendants 0\nnr_dying_descendants 0\n',
  pid: 1,
}));

vi.mock('node:process', () => ({
  default: {
    get pid() {
      return kernel.pid;
    },
    version: process.version,
    hrtime: process.hrtime,
  },
}));

vi.mock('node:fs/promises', () => ({
  lstat: () => Promise.resolve({ dev: 42n, ino: kernel.inode, isDirectory: () => true }),
  readdir: () => Promise.resolve(kernel.members),
  statfs: (path: string) => Promise.resolve({ type: path === '/proc' ? 0x9fa0 : 0x63677270 }),
  readFile: (path: string) => {
    const files = new Map([
      ['/proc/self/cgroup', '0::/\n'],
      [
        '/proc/self/mountinfo',
        '7 6 0:42 / /sys/fs/cgroup ' + kernel.mountMode + ' - cgroup2 cgroup rw\n',
      ],
      ['/sys/fs/cgroup/cgroup.procs', kernel.procs],
      ['/sys/fs/cgroup/cgroup.stat', kernel.descendants],
    ]);
    return Promise.resolve(files.get(path));
  },
}));

function fixture(hardAt = process.hrtime.bigint() + 10000000000n) {
  const supervisor = {
    unitId: 'a'.repeat(64),
    generation: 'b'.repeat(32),
    guardReviewSha256: 'c'.repeat(64),
    hardAt,
  };
  return { supervisor, binding: new LinuxVoiceExecutionBinding(supervisor) };
}

async function withDeadline(run: (deadline: VoiceDeadline) => Promise<void>) {
  const deadline = new VoiceDeadline(
    new AbortController().signal,
    process.hrtime.bigint() + 5000000000n,
  );
  try {
    await run(deadline);
  } finally {
    deadline.dispose();
  }
}

beforeEach(() => {
  Object.assign(kernel, {
    procs: '1\n',
    members: ['1', 'self', 'thread-self'],
    inode: 7n,
    mountMode: 'ro',
    descendants: 'nr_descendants 0\nnr_dying_descendants 0\n',
    pid: 1,
  });
});

describe('isolated voice execution binding with controlled kernel observations', () => {
  it('returns a fresh empty receipt tied to the admitted worker', async () => {
    const { binding, supervisor } = fixture();

    await withDeadline(async (deadline) => {
      const unit = await binding.admit(deadline);
      const before = process.hrtime.bigint();
      const receipt = await unit.confirmNativeEmpty();

      expect(receipt).toMatchObject({
        unitId: supervisor.unitId,
        generation: supervisor.generation,
        cgroupInode: '42:7',
        nativePids: [],
      });
      expect(receipt.observedAt).toBeGreaterThanOrEqual(before);
    });
  });

  it('refuses reuse of the same worker admission', async () => {
    const { binding } = fixture();

    await withDeadline(async (deadline) => {
      await binding.admit(deadline);

      await expect(binding.admit(deadline)).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('refuses a worker running outside PID 1', async () => {
    const { binding } = fixture();
    kernel.pid = 2;

    await withDeadline(async (deadline) => {
      await expect(binding.admit(deadline)).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('refuses a writable cgroup mount', async () => {
    const { binding } = fixture();
    kernel.mountMode = 'rw';

    await withDeadline(async (deadline) => {
      await expect(binding.admit(deadline)).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('refuses a descendant cgroup that is still being removed', async () => {
    const { binding } = fixture();
    kernel.descendants = 'nr_descendants 0\nnr_dying_descendants 1\n';

    await withDeadline(async (deadline) => {
      await expect(binding.admit(deadline)).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('refuses an empty receipt while a native process survives', async () => {
    const { binding } = fixture();

    await withDeadline(async (deadline) => {
      const unit = await binding.admit(deadline);
      kernel.procs = '1\n42\n';

      await expect(unit.confirmNativeEmpty()).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('refuses an empty receipt while an unreaped PID is visible only in procfs', async () => {
    const { binding } = fixture();

    await withDeadline(async (deadline) => {
      const unit = await binding.admit(deadline);
      kernel.members.push('42');

      await expect(unit.confirmNativeEmpty()).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('refuses an empty receipt after the cgroup inode changes', async () => {
    const { binding } = fixture();

    await withDeadline(async (deadline) => {
      const unit = await binding.admit(deadline);
      kernel.inode = 8n;

      await expect(unit.confirmNativeEmpty()).rejects.toMatchObject({ reason: 'unavailable' });
    });
  });

  it('stops the job before resource acquisition when the supervisor deadline has passed', async () => {
    const { binding } = fixture(process.hrtime.bigint() - 1n);
    const jobs = new LinuxVoiceNativeJobs(
      { slots: '/slots', input: '/input', output: '/output' },
      binding,
    );
    const work = vi.fn();

    await expect(
      jobs.run(
        {
          bytes: Buffer.from('synthetic'),
          provider: 'telegram',
          signal: new AbortController().signal,
        },
        work,
      ),
    ).rejects.toMatchObject({ reason: 'timeout' });
    expect(work).not.toHaveBeenCalled();
  });
});

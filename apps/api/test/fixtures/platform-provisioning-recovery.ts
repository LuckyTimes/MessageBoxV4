import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { z } from 'zod';
import {
  openProvisioningHttpFixture,
  type PlatformScenario,
  type ProvisioningHttpFixture,
} from './platform-provisioning.js';

const origin = 'https://provisioning.example.invalid';
const markerSchema = z.object({
  type: z.string(),
  url: z.string().optional(),
  tenantId: z.uuid().optional(),
  ownerId: z.uuid().optional(),
  acquired: z.boolean().optional(),
  pid: z.number().optional(),
});
type Marker = z.infer<typeof markerSchema>;
type Mode = 'owner-failure' | 'barrier';
type ChildEvent = Readonly<{ type: string; pid: number | undefined; stopped?: boolean }>;

function marker(child: ChildProcess, type: string, timeout = 10000): Promise<Marker> {
  return new Promise((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      child.off('message', listener);
      child.off('exit', exited);
    };
    const listener = (input: unknown) => {
      const parsed = markerSchema.safeParse(input);
      if (parsed.success && parsed.data.type === type) {
        finish();
        resolve(parsed.data);
      }
    };
    const exited = () => {
      finish();
      reject(new Error('Recovery child exited before marker: ' + type));
    };
    const timer = setTimeout(() => {
      finish();
      reject(new Error('Recovery child marker timed out: ' + type));
    }, timeout);
    child.on('message', listener);
    child.once('exit', exited);
  });
}
async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
  try {
    await exited;
  } finally {
    clearTimeout(timer);
  }
}
function start(platform: ProvisioningHttpFixture): ChildProcess {
  return spawn(
    process.execPath,
    [new URL('./platform-provisioning-recovery-child.mjs', import.meta.url).pathname],
    {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        DATABASE_URL: platform.database.runtimeUrl,
        LOCAL_AUTH_PUBLIC_ORIGIN: origin,
        PROVISIONING_DEPLOYMENT_ID: platform.deploymentId,
        PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID: 'synthetic',
        PROVISIONING_FINGERPRINT_KEYS: JSON.stringify({
          synthetic: Buffer.alloc(32, 24).toString('base64url'),
        }),
      },
    },
  );
}
function headers(scenario: PlatformScenario): Record<string, string> {
  return {
    cookie: 'mb_platform_session=' + scenario.credential,
    origin,
    'x-csrf-token': scenario.csrf,
    'content-type': 'application/json',
  };
}
export interface ProvisioningRecoveryFixture {
  readonly platform: ProvisioningHttpFixture;
  readonly events: readonly ChildEvent[];
  arm(target: string, mode: Mode): Promise<void>;
  marker(type: string, timeout?: number): Promise<Marker>;
  release(): Promise<void>;
  restart(): Promise<void>;
  post(scenario: PlatformScenario, body: unknown): Promise<Response>;
  suspend(scenario: PlatformScenario, tenantId: string, revision: number): Promise<Response>;
  close(): Promise<void>;
}
function ipcActions(
  current: () => ChildProcess,
): Pick<ProvisioningRecoveryFixture, 'arm' | 'marker' | 'release'> {
  return {
    arm: async (target, mode) => {
      const child = current();
      const armed = marker(child, 'armed');
      child.send({ type: 'arm', target, mode });
      await armed;
    },
    marker: (type, timeout) => marker(current(), type, timeout),
    release: async () => {
      const child = current();
      const released = marker(child, 'released');
      child.send({ type: 'release' });
      await released;
    },
  };
}
function httpActions(current: () => string): Pick<ProvisioningRecoveryFixture, 'post' | 'suspend'> {
  return {
    post: (scenario, body) =>
      fetch(current() + '/api/v1/platform/workspaces', {
        method: 'POST',
        headers: headers(scenario),
        body: JSON.stringify(body),
      }),
    suspend: (scenario, tenantId, revision) =>
      fetch(current() + '/api/v1/platform/workspaces/' + tenantId + '/lifecycle', {
        method: 'PATCH',
        headers: headers(scenario),
        body: JSON.stringify({ targetState: 'suspended', expectedLifecycleRevision: revision }),
      }),
  };
}
export async function openProvisioningRecoveryFixture(): Promise<ProvisioningRecoveryFixture> {
  const platform = await openProvisioningHttpFixture();
  let child = start(platform);
  const events: ChildEvent[] = [];
  let base = '';
  const ready = async () => {
    const message = await marker(child, 'ready');
    if (!message.url) throw new Error('Missing recovery listener');
    base = message.url;
    events.push({ type: 'start', pid: child.pid });
  };
  const stopCurrent = async () => {
    await stop(child);
    events.push({
      type: 'stop',
      pid: child.pid,
      stopped: child.exitCode !== null || child.signalCode !== null,
    });
  };
  try {
    await ready();
    return {
      platform,
      events,
      ...ipcActions(() => child),
      restart: async () => {
        await stopCurrent();
        child = start(platform);
        await ready();
      },
      ...httpActions(() => base),
      close: async () => {
        try {
          await stopCurrent();
        } finally {
          await platform.close();
        }
      },
    };
  } catch (error) {
    try {
      await stopCurrent();
    } finally {
      await platform.close();
    }
    throw error;
  }
}

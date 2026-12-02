import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { z } from 'zod';
import {
  openProvisioningHttpFixture,
  type PlatformScenario,
  type ProvisioningHttpFixture,
} from './platform-provisioning.js';

const origin = 'https://provisioning.example.invalid';
const messageSchema = z.object({ type: z.string(), url: z.string().optional() });
type FaultMode = 'save' | 'audit-recoverable' | 'audit-fatal' | 'barrier';

function waitMessage(
  child: ChildProcess,
  type: string,
  timeout = 10000,
): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      child.off('message', listener);
      child.off('exit', exited);
    };
    const listener = (message: unknown) => {
      const parsed = messageSchema.safeParse(message);
      if (parsed.success && parsed.data.type === type) {
        finish();
        resolve(parsed.data.url);
      }
    };
    const exited = () => {
      finish();
      reject(new Error('Lifecycle fixture exited'));
    };
    const timer = setTimeout(() => {
      finish();
      reject(new Error('Lifecycle marker timeout: ' + type));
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
function startChild(platform: ProvisioningHttpFixture): ChildProcess {
  return spawn(
    process.execPath,
    [new URL('./workspace-lifecycle-child.mjs', import.meta.url).pathname],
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
export interface LifecycleFaultFixture {
  readonly platform: ProvisioningHttpFixture;
  arm(target: string, mode: FaultMode): Promise<void>;
  blocked(): Promise<string | undefined>;
  change(scenario: PlatformScenario, tenantId: string, revision: number): Promise<Response>;
  close(): Promise<void>;
}
export async function openLifecycleFaultFixture(): Promise<LifecycleFaultFixture> {
  const platform = await openProvisioningHttpFixture();
  const child = startChild(platform);
  try {
    const base = await waitMessage(child, 'ready');
    if (!base) throw new Error('Missing lifecycle listener');
    return {
      platform,
      arm: async (target: string, mode: FaultMode) => {
        const armed = waitMessage(child, 'armed');
        child.send({ target, mode });
        await armed;
      },
      blocked: () => waitMessage(child, 'blocked', 800),
      change: (scenario: PlatformScenario, tenantId: string, revision: number) =>
        fetch(base + '/api/v1/platform/workspaces/' + tenantId + '/lifecycle', {
          method: 'PATCH',
          headers: {
            cookie: 'mb_platform_session=' + scenario.credential,
            origin,
            'x-csrf-token': scenario.csrf,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ targetState: 'suspended', expectedLifecycleRevision: revision }),
        }),
      close: async () => {
        await stop(child);
        await platform.close();
      },
    };
  } catch (error) {
    await stop(child);
    await platform.close();
    throw error;
  }
}

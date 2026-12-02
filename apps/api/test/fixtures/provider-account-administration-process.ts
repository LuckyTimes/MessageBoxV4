import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import type { AccessScenario } from './access.js';
import type { ProviderAccountsFixture } from './provider-accounts.js';

const accountSnapshot = z.strictObject({
  id: z.uuid(),
  resourceRevision: z.int().positive(),
  configVersion: z.int().nonnegative(),
  accountGeneration: z.int().nonnegative(),
  enabled: z.boolean(),
  archived: z.boolean(),
});
const snapshot = z.strictObject({
  id: z.uuid(),
  type: z.literal('snapshot'),
  pid: z.int().positive(),
  database: z.literal('mb4_synthetic_verify'),
  account: accountSnapshot,
  pending: z.array(
    z.strictObject({
      id: z.uuid(),
      accountId: z.uuid(),
      accountGeneration: z.int().nonnegative(),
      reason: z.enum(['disable', 'archive']),
      state: z.enum(['pending', 'unsupported', 'unknown', 'completed']),
    }),
  ),
});
const reply = z.discriminatedUnion('type', [
  z.strictObject({ id: z.uuid(), type: z.literal('ready'), pid: z.int().positive() }),
  snapshot,
  z.strictObject({
    id: z.uuid(),
    type: z.literal('error'),
    code: z.literal('FIXTURE_CONTROL_FAILED'),
    phase: z.enum(['target', 'composition', 'read']),
  }),
]);
type Reply = z.infer<typeof reply>;
type Snapshot = z.infer<typeof snapshot>;
type Command =
  | Readonly<{ command: 'start' }>
  | Readonly<{ command: 'read'; credential: string; accountId: string }>;
type ExitReceipt = Readonly<{
  pid: number | null;
  code: number | null;
  signal: NodeJS.Signals | null;
  stopRequested: boolean;
  forced: boolean;
}>;
export type RegistryRestartObservation = Readonly<{
  first: Snapshot;
  second: Snapshot;
  exits: readonly ExitReceipt[];
  artifactPath: string;
}>;
async function requireGeneratedReceipt(
  admitted: Readonly<{ generatedBatch: string; generatedReceiptSha256: string }>,
): Promise<void> {
  const directory = new URL('../../../../.cache/messagebox-v4/MB4-020/', import.meta.url);
  const receipt = await readFile(
    new URL('generated-batch-' + admitted.generatedBatch + '.json', directory),
  );
  if (createHash('sha256').update(receipt).digest('hex') !== admitted.generatedReceiptSha256)
    throw new Error('Registry generated receipt mismatch');
}
async function syntheticUrl(value: string): Promise<string> {
  const admitted = z
    .object({
      marker: z.literal('messagebox-synthetic-database-v1'),
      database: z.literal('mb4_synthetic_verify'),
      runtimeUrl: z.url(),
      generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
      generatedBatch: z.string().regex(/^[0-9_]+$/),
    })
    .parse(
      JSON.parse(
        await readFile(
          new URL('../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json', import.meta.url),
          'utf8',
        ),
      ),
    );
  const url = new URL(value);
  if (
    url.hostname !== '127.0.0.1' ||
    url.port !== '15433' ||
    url.pathname !== '/' + admitted.database ||
    decodeURIComponent(url.username) !== 'mb4_runtime' ||
    url.href !== new URL(admitted.runtimeUrl).href
  )
    throw new Error('Registry restart target is not admitted');
  await requireGeneratedReceipt(admitted);
  return url.href;
}
function launch(runtimeUrl: string): ChildProcess {
  return spawn(
    process.execPath,
    [new URL('./provider-account-administration-child.mjs', import.meta.url).pathname],
    {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        CORS_ORIGINS: '',
        DATABASE_URL: runtimeUrl,
        LOCAL_AUTH_PUBLIC_ORIGIN: 'http://registry-fixture.invalid',
        LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
      },
    },
  );
}
function request(child: ChildProcess, command: Command): Promise<Reply> {
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const dispose = () => {
      clearTimeout(timer);
      child.off('message', message);
      child.off('exit', exited);
      child.off('error', failed);
    };
    const failed = (cause: Error) => {
      dispose();
      reject(new Error('Registry fixture IPC failed', { cause }));
    };
    const message = (value: unknown) => {
      const parsed = reply.safeParse(value);
      if (!parsed.success || parsed.data.id !== id) return;
      dispose();
      resolve(parsed.data);
    };
    const exited = () => {
      failed(new Error('Registry child exited before reply'));
    };
    const timer = setTimeout(() => {
      failed(new Error('Registry reply deadline'));
    }, 10000);
    child.on('message', message);
    child.once('exit', exited);
    child.once('error', failed);
    child.send({ id, ...command }, (error) => {
      if (error) failed(error);
    });
  });
}
async function stop(child: ChildProcess): Promise<ExitReceipt> {
  const pid = child.pid ?? null;
  if (child.exitCode !== null || child.signalCode !== null || pid === null)
    return {
      pid,
      code: child.exitCode,
      signal: child.signalCode,
      stopRequested: false,
      forced: false,
    };
  return new Promise((resolve, reject) => {
    let forced = false;
    const dispose = () => {
      clearTimeout(killTimer);
      clearTimeout(deadline);
      child.off('exit', exited);
      child.off('error', failed);
    };
    const exited = (code: number | null, signal: NodeJS.Signals | null) => {
      dispose();
      resolve({ pid, code, signal, stopRequested: true, forced });
    };
    const failed = (cause: Error) => {
      dispose();
      child.kill('SIGKILL');
      reject(new Error('Registry fixture close failed', { cause }));
    };
    const killTimer = setTimeout(() => {
      forced = true;
      child.kill('SIGKILL');
    }, 5000);
    const deadline = setTimeout(() => {
      failed(new Error('Registry close deadline'));
    }, 7000);
    child.once('exit', exited);
    child.once('error', failed);
    child.kill('SIGTERM');
  });
}
async function readOne(
  runtimeUrl: string,
  credential: string,
  accountId: string,
  observations: { exits: ExitReceipt[]; snapshots: Snapshot[] },
): Promise<Snapshot> {
  const child = launch(runtimeUrl);
  try {
    const ready = await request(child, { command: 'start' });
    if (ready.type === 'error') throw new Error(ready.code + ':' + ready.phase);
    if (ready.type !== 'ready' || ready.pid !== child.pid)
      throw new Error('Registry child start was not confirmed');
    const result = await request(child, { command: 'read', credential, accountId });
    if (result.type === 'error') throw new Error(result.code + ':' + result.phase);
    if (result.type !== 'snapshot' || result.pid !== child.pid)
      throw new Error('Registry child snapshot was not confirmed');
    observations.snapshots.push(result);
    return result;
  } finally {
    observations.exits.push(await stop(child));
  }
}
export async function readAcrossAdministrationRestart(
  fixture: ProviderAccountsFixture,
  scenario: AccessScenario,
  accountId: string,
): Promise<RegistryRestartObservation> {
  const id = z.uuid().parse(accountId).toLowerCase();
  const url = await syntheticUrl(fixture.access.database.runtimeUrl);
  const observations: { exits: ExitReceipt[]; snapshots: Snapshot[] } = {
    exits: [],
    snapshots: [],
  };
  const directory = new URL(
    '../../../../.cache/messagebox-v4/MB4-045/finish-20261113/remaining/runtime/',
    import.meta.url,
  );
  const artifact = new URL('L10-process-' + id + '.json', directory);
  let completed = false;
  try {
    const first = await readOne(url, scenario.cookie, id, observations);
    const second = await readOne(url, scenario.cookie, id, observations);
    completed = true;
    return {
      first,
      second,
      exits: Object.freeze(observations.exits),
      artifactPath: artifact.pathname,
    };
  } finally {
    await mkdir(directory, { recursive: true });
    await writeFile(artifact, JSON.stringify({ completed, ...observations }, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    });
  }
}

import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import type { AccessScenario } from './access.js';
import type { ProviderAccountsFixture } from './provider-accounts.js';

const resource = z.strictObject({
  accountId: z.uuid(),
  provider: z.enum(['telegram', 'whatsapp', 'max']),
  resourceRevision: z.int().positive(),
  configVersion: z.int().nonnegative(),
  accountGeneration: z.int().nonnegative(),
  observation: z.enum(['unobserved', 'disconnected', 'connected']),
  readiness: z.literal('unknown'),
});
const snapshot = z.strictObject({
  id: z.uuid(),
  type: z.literal('snapshot'),
  pid: z.int().positive(),
  database: z.literal('mb4_synthetic_verify'),
  initial: resource,
  fresh: resource,
  copiedRejected: z.literal(true),
  renameRejected: z.literal(true),
  disableRejected: z.literal(true),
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
export type ResourceProcessObservation = Readonly<{
  first: Snapshot;
  second: Snapshot;
  exits: readonly ExitReceipt[];
  artifactPaths: readonly string[];
}>;
export type ResourceChildObservation = Readonly<{
  snapshots: readonly Snapshot[];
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
      generatedBatch: z.literal('045_002'),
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
    [new URL('./provider-account-resource-child.mjs', import.meta.url).pathname],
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
export class ResourceProcessFixture {
  private readonly snapshots: Snapshot[] = [];
  private readonly exits: ExitReceipt[] = [];
  private closed: Promise<ResourceChildObservation> | undefined;
  private readonly artifact = new URL(
    '../../../../.cache/messagebox-v4/MB4-044/finish-20261113/P1/runtime/P15-managed-' +
      randomUUID() + '.json', import.meta.url,
  );
  constructor(private readonly child: ChildProcess) {}
  async start(): Promise<void> {
    const ready = await request(this.child, { command: 'start' });
    if (ready.type === 'error') throw new Error(ready.code + ':' + ready.phase);
    if (ready.type !== 'ready' || ready.pid !== this.child.pid)
      throw new Error('Resource child start was not confirmed');
  }
  async read(scenario: AccessScenario, accountId: string): Promise<Snapshot> {
    const id = z.uuid().parse(accountId).toLowerCase();
    const result = await request(this.child, {
      command: 'read', credential: scenario.cookie, accountId: id,
    });
    if (result.type === 'error') throw new Error(result.code + ':' + result.phase);
    if (result.type !== 'snapshot' || result.pid !== this.child.pid)
      throw new Error('Resource child snapshot was not confirmed');
    this.snapshots.push(result);
    return result;
  }
  close(): Promise<ResourceChildObservation> {
    this.closed ??= this.finish();
    return this.closed;
  }
  private async finish(): Promise<ResourceChildObservation> {
    let completed = false;
    try {
      this.exits.push(await stop(this.child));
      completed = true;
      return {
        snapshots: Object.freeze([...this.snapshots]),
        exits: Object.freeze([...this.exits]),
        artifactPath: this.artifact.pathname,
      };
    } finally {
      await mkdir(new URL('./', this.artifact), { recursive: true });
      await writeFile(this.artifact,
        JSON.stringify({ completed, snapshots: this.snapshots, exits: this.exits }, null, 2) + '\n',
        { flag: 'wx', mode: 0o600 });
    }
  }
}
export async function openResourceProcess(
  fixture: ProviderAccountsFixture,
): Promise<ResourceProcessFixture> {
  const url = await syntheticUrl(fixture.access.database.runtimeUrl);
  return new ResourceProcessFixture(launch(url));
}

import { appendFileSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { z } from 'zod';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const attachmentChild = resolve(root, 'apps/api/test/fixtures/media-delivery-child.mjs');
export function attachmentGroup(): string {
  const run = process.env['RUN_ID'] ?? '';
  const match = /^d59(matrix|fences|states|sessions|assoc)[0-9]+$/u.exec(run);
  return z.enum(['matrix', 'fences', 'states', 'sessions', 'assoc']).parse(match?.[1]);
}

function runId(): string {
  attachmentGroup();
  return z.string().parse(process.env['RUN_ID']);
}
export function attachmentJournal(value: unknown): void {
  appendFileSync(
    resolve(
      root,
      '.cache/messagebox-v4/MB4-059/orca-continuation',
      'resources-' + runId() + '.jsonl',
    ),
    JSON.stringify(value) + '\n',
    { mode: 0o600 },
  );
}
export class AttachmentStorageFixture {
  readonly root = resolve(
    root,
    '.cache/messagebox-v4/MB4-059/orca-continuation',
    'files-' + randomUUID(),
  );
  async open(): Promise<void> {
    attachmentJournal({ kind: 'storage-reserved', root: this.root });
    await mkdir(this.root, { recursive: true, mode: 0o700 });
  }
  async files(): Promise<readonly string[]> {
    const tenants = await readdir(this.root);
    const result: string[] = [];
    for (const tenant of tenants) {
      const files = await readdir(join(this.root, tenant));
      result.push(...files.map((file) => join(this.root, tenant, file)));
    }
    return result;
  }
  async hashes(): Promise<readonly string[]> {
    const files = await this.files();
    return Promise.all(
      files.map(async (file) =>
        createHash('sha256')
          .update(await readFile(file))
          .digest('hex'),
      ),
    );
  }
  async close(): Promise<void> {
    await rm(this.root, { recursive: true });
    attachmentJournal({ kind: 'storage-removed', root: this.root });
  }
}
export class AttachmentHttpProcess {
  plannedCrashes = 0;
  private child: ChildProcess | undefined;
  async open(storageRoot: string): Promise<string> {
    attachmentJournal({ kind: 'child-reserved', path: attachmentChild, storageRoot });
    const child = spawn(process.execPath, [attachmentChild], {
      cwd: root,
      env: {
        PATH: process.env['PATH'],
        DATABASE_URL: await attachmentRuntimeUrl(),
        NODE_ENV: 'test',
        RUN_ID: runId(),
        LOCAL_AUTH_PUBLIC_ORIGIN: 'https://attachment-fixture.invalid',
        LOCAL_AUTH_RATE_KEY: Buffer.alloc(32, 7).toString('base64url'),
        MESSAGEBOX_MEDIA_STORAGE_ROOT: storageRoot,
      },
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    attachmentJournal({ kind: 'child-spawned', pid: child.pid });
    child.once('exit', (code, signal) => {
      attachmentJournal({ kind: 'child-exit', pid: child.pid, code, signal });
    });
    this.captureStartup(child);
    this.child = child;
    return this.awaitReady(child);
  }
  private awaitReady(child: ChildProcess): Promise<string> {
    return new Promise<string>((accept, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Attachment HTTP startup timeout'));
      }, 15000);
      child.once('error', () => {
        clearTimeout(timeout);
        reject(new Error('Attachment HTTP startup failed'));
      });
      child.once('exit', (code) => {
        clearTimeout(timeout);
        reject(new Error('Attachment HTTP exited ' + String(code)));
      });
      child.on('message', (message: unknown) => {
        if (z.object({ kind: z.literal('manifest-ready') }).safeParse(message).success) {
          child.send({ kind: 'start' });
          return;
        }
        const parsed = z
          .object({ kind: z.literal('ready'), base: z.url(), pid: z.number().int() })
          .safeParse(message);
        if (!parsed.success) return;
        const target = new URL(parsed.data.base);
        if (
          target.protocol !== 'http:' ||
          target.hostname !== '127.0.0.1' ||
          parsed.data.pid !== child.pid
        )
          return;
        clearTimeout(timeout);
        accept(target.origin);
      });
    });
  }
  private captureStartup(child: ChildProcess): void {
    let remaining = 8192;
    child.stderr?.on('data', (chunk: Buffer) => {
      if (remaining <= 0) return;
      const text = chunk.subarray(0, remaining).toString('utf8');
      remaining -= chunk.length;
      const kind = text.includes('SyntaxError') ? 'SyntaxError' : 'stderr';
      appendFileSync(
        resolve(root, '.cache/messagebox-v4/MB4-059/orca-continuation', runId() + '.startup.jsonl'),
        JSON.stringify({
          pid: child.pid,
          kind,
          bytes: chunk.length,
          namedExport: text.includes('Named export'),
          databaseError: text.includes('DatabaseError'),
        }) + '\n',
        { mode: 0o600 },
      );
    });
  }
  async request(input: Readonly<Record<string, unknown>>): Promise<unknown> {
    const child = this.child;
    if (!child?.connected) throw new Error('Attachment child unavailable');
    const requestId = randomUUID();
    return new Promise((accept, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Attachment request timeout'));
      }, 5000);
      const receive = (message: unknown): void => {
        const parsed = z
          .object({
            kind: z.literal('attachment-response'),
            requestId: z.string(),
            result: z.unknown(),
          })
          .safeParse(message);
        if (!parsed.success || parsed.data.requestId !== requestId) return;
        clearTimeout(timeout);
        child.off('message', receive);
        accept(parsed.data.result);
      };
      child.on('message', receive);
      child.send({ ...input, kind: 'attachment-request', requestId });
    });
  }
  async crash(): Promise<void> {
    const child = this.child;
    if (child?.exitCode !== null) throw new Error('No owned child to crash');
    await new Promise<void>((accept, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Owned crash timeout'));
      }, 5000);
      child.once('exit', (_code, signal) => {
        clearTimeout(timer);
        if (signal === 'SIGKILL') accept();
        else reject(new Error('Unexpected owned crash outcome'));
      });
      if (!child.kill('SIGKILL')) {
        clearTimeout(timer);
        reject(new Error('Owned crash failed'));
      }
    });
    this.plannedCrashes++;
    this.child = undefined;
  }
  async close(): Promise<void> {
    const child = this.child;
    if (child?.exitCode !== null) return;
    await new Promise<void>((accept, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Attachment HTTP shutdown timeout'));
      }, 15000);
      child.once('exit', (code) => {
        clearTimeout(timeout);
        if (code === 0) accept();
        else reject(new Error('Attachment HTTP abnormal exit'));
      });
      child.send({ kind: 'close' });
    });
  }
}
export async function attachmentRuntimeUrl(): Promise<string> {
  const profile: unknown = JSON.parse(
    await readFile(resolve(root, '.cache/messagebox-v4/MB4-020/runtime-fixture.json'), 'utf8'),
  );
  return z.object({ runtimeUrl: z.url() }).parse(profile).runtimeUrl;
}
export async function attachmentEvidence(value: unknown): Promise<void> {
  await writeFile(
    resolve(
      root,
      '.cache/messagebox-v4/MB4-059/orca-continuation/http-storage-result-' + runId() + '.json',
    ),
    JSON.stringify(value, null, 2) + '\n',
    { mode: 0o600 },
  );
}

export function extraAttachmentFile(boundary: string, include: boolean): Buffer {
  return Buffer.from(
    include
      ? '\r\n--' +
          boundary +
          '\r\nContent-Disposition: form-data; name="file"; filename="second.txt"\r\nContent-Type: text/plain\r\n\r\nsecond'
      : '',
  );
}

const pendingDeliveryWork = new Set<Promise<Response>>();
let deliveryFailure: unknown;
export function guardAttachmentAction(): void {
  if (deliveryFailure) throw new Error('Previous delivery work failed', { cause: deliveryFailure });
}
export async function attachmentHttpAction(work: () => Promise<Response>): Promise<Response> {
  guardAttachmentAction();
  const pending = work();
  pendingDeliveryWork.add(pending);
  try {
    return await pending;
  } catch (error) {
    deliveryFailure = error;
    throw error;
  } finally {
    pendingDeliveryWork.delete(pending);
  }
}
export async function drainDeliveryWork(): Promise<void> {
  await Promise.allSettled([...pendingDeliveryWork]);
}

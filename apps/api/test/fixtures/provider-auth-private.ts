import { fork, type ChildProcess } from 'node:child_process';
import { open, readFile, writeFile, type FileHandle } from 'node:fs/promises';
import { z } from 'zod';

const reply = z.object({
  id: z.number(),
  result: z.unknown().optional(),
  error: z.string().optional(),
  failure: z
    .object({
      phase: z.string().regex(/^[a-z-]+$/),
      errorClass: z.string().regex(/^[A-Za-z]+$/),
      identifier: z.string().regex(/^[A-Za-z]+$/),
    })
    .optional(),
});
export class ProviderAuthChild {
  private sequence = 0;
  private child: ChildProcess | undefined;
  private log: FileHandle | undefined;
  private readonly pending = new Map<
    number,
    {
      resolve(value: unknown): void;
      reject(error: Error): void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  private readonly held = new Set<string>();
  private readonly finals = new Set<string>();
  origin = '';
  databaseApplicationName = '';
  constructor(private readonly directory: string) {}
  async start(runtimeUrl: string, privateRoot: string): Promise<void> {
    const script = new URL('./provider-auth-child.mjs', import.meta.url);
    await writeFile(
      this.directory + '/child-before.json',
      JSON.stringify({
        script: script.pathname,
        privateRoot,
        diagnosticPath: this.directory + '/startup-error.json',
      }),
      { flag: 'wx', mode: 0o600 },
    );
    this.log = await open(this.directory + '/child.log', 'wx', 0o600);
    this.child = fork(script, [], {
      stdio: ['ignore', this.log.fd, this.log.fd, 'ipc'],
      execArgv: [],
    });
    this.child.on('message', (message: unknown) => {
      this.receive(message);
    });
    this.child.on('exit', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('Child exited'));
      }
      this.pending.clear();
    });
    const result = z
      .object({ origin: z.url(), pid: z.number(), databaseApplicationName: z.string() })
      .parse(
        await this.command({
          command: 'start',
          runtimeUrl,
          privateRoot,
          diagnosticPath: this.directory + '/startup-error.json',
        }),
      );
    this.origin = result.origin;
    this.databaseApplicationName = result.databaseApplicationName;
    await writeFile(this.directory + '/child-started.json', JSON.stringify({ pid: result.pid }), {
      flag: 'wx',
      mode: 0o600,
    });
  }
  private receive(message: unknown): void {
    const event = z
      .object({ event: z.enum(['held', 'final']), accountId: z.uuid() })
      .safeParse(message);
    if (event.success) {
      (event.data.event === 'held' ? this.held : this.finals).add(event.data.accountId);
      return;
    }
    const parsed = reply.safeParse(message);
    if (!parsed.success) return;
    const pending = this.pending.get(parsed.data.id);
    if (!pending) return;
    this.pending.delete(parsed.data.id);
    clearTimeout(pending.timer);
    if (parsed.data.error)
      pending.reject(new Error('Child command failed ' + JSON.stringify(parsed.data.failure)));
    else pending.resolve(parsed.data.result);
  }
  command(input: Readonly<Record<string, unknown>>): Promise<unknown> {
    const child = this.child;
    if (!child?.connected) throw new Error('Child unavailable');
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Child deadline'));
      }, 15000);
      this.pending.set(id, { resolve, reject, timer });
      child.send({ ...input, id });
    });
  }
  async waitHeld(accountId: string): Promise<void> {
    const deadline = Date.now() + 10000;
    while (!this.held.has(accountId)) {
      if (Date.now() > deadline) throw new Error('Barrier deadline');
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
    }
  }
  async waitFinal(accountId: string): Promise<void> {
    const deadline = Date.now() + 10000;
    while (!this.finals.has(accountId)) {
      if (Date.now() > deadline) throw new Error('Final barrier deadline');
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
    }
  }
  async logRecordCount(): Promise<number> {
    const log = await readFile(this.directory + '/child.log', 'utf8');
    return [...log.matchAll(/"operation"\s*:\s*"http"/g)].length;
  }
  async logContains(value: string): Promise<boolean> {
    return (await readFile(this.directory + '/child.log', 'utf8')).includes(value);
  }
  async close(): Promise<void> {
    const child = this.child;
    if (!child) return;
    try {
      if (child.connected) await this.command({ command: 'stop' });
    } finally {
      if (child.connected) child.disconnect();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null) {
          resolve();
          return;
        }
        const timer = setTimeout(() => {
          child.kill('SIGTERM');
        }, 5000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      await this.log?.close();
      this.child = undefined;
    }
  }
}

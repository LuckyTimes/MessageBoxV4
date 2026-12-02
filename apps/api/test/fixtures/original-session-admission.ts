import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { LocalAuthScenario } from './local-auth.js';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';

const response = z.object({
  id: z.string(),
  done: z.boolean().optional(),
  ok: z.boolean().optional(),
  event: z.string().optional(),
  pid: z.number().optional(),
  code: z.string().optional(),
  value: z.unknown().optional(),
});
type Reply = z.infer<typeof response>;
interface Pending {
  readonly resolve: (reply: Reply) => void;
  readonly entered: (pid: number) => void;
  worked: boolean;
}
export class OriginalAdmissionProcess {
  private readonly pending = new Map<string, Pending>();
  private constructor(private readonly child: ChildProcess) {
    child.on('message', (message: unknown) => {
      const parsed = response.safeParse(message);
      if (!parsed.success) return;
      const reply = parsed.data;
      const pending = this.pending.get(reply.id);
      if (!pending) return;
      if (reply.event === 'work') pending.worked = true;
      if (reply.event === 'entered' && reply.pid) pending.entered(reply.pid);
      if (reply.done) {
        this.pending.delete(reply.id);
        pending.resolve(reply);
      }
    });
  }
  static async open(runtimeUrl: string): Promise<OriginalAdmissionProcess> {
    const child = spawn(
      'node',
      [fileURLToPath(new URL('./original-session-admission.mjs', import.meta.url))],
      {
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      },
    );
    const result = new OriginalAdmissionProcess(child);
    let diagnostic = '';
    child.stderr?.on('data', (chunk: Buffer) => {
      diagnostic += chunk.toString();
    });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error('Production DI boot timed out: ' + diagnostic));
      }, 10000);
      child.on('message', (message: unknown) => {
        if (message === 'configuration-ready') child.send(runtimeUrl);
        if (message === 'ready') {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error('Production DI exited: ' + String(code) + diagnostic));
      });
    });
    return result;
  }
  start(input: Readonly<Record<string, unknown>>): Readonly<{
    ready: Promise<number>;
    done: Promise<Reply>;
    worked: () => boolean;
    release: () => boolean;
  }> {
    const id = randomUUID();
    let entered = (_pid: number): void => {
      throw new Error('Missing barrier');
    };
    const ready = new Promise<number>((resolve) => {
      entered = resolve;
    });
    let pending: Pending;
    const done = new Promise<Reply>((resolve) => {
      pending = { resolve, entered, worked: false };
      this.pending.set(id, pending);
    });
    this.child.send({ ...input, id });
    return {
      ready,
      done,
      worked: () => this.pending.get(id)?.worked ?? pending.worked,
      release: () => this.child.send({ id, op: 'release' }),
    };
  }
  async capture(s: LocalAuthScenario): Promise<unknown> {
    const reply = await this.start({ op: 'capture', s: scenario(s) }).done;
    if (!reply.ok) throw new Error('Production capture failed: ' + String(reply.code));
    return reply.value;
  }
  async close(): Promise<void> {
    if (this.child.exitCode !== null || !this.child.connected) return;
    const exited = once(this.child, 'exit');
    this.child.send('close');
    const timer = setTimeout(() => {
      this.child.kill();
    }, 5000);
    await exited;
    clearTimeout(timer);
  }
}
export function scenario(
  s: LocalAuthScenario,
): LocalAuthScenario & Readonly<{ csrfToken: string }> {
  return { ...s, csrfToken: deriveLocalSessionCsrf(s.cookie) };
}

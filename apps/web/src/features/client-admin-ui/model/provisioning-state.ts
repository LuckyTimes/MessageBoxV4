import type {
  MessageBoxProvisionWorkspaceRequest,
  MessageBoxProvisionWorkspaceResponse,
  MessageBoxWorkspaceLifecycleResponse,
} from '@app/contracts';
import { HttpFailure } from '#shared/api';
import { provisionWorkspace, readWorkspace, changeWorkspace } from '../api/platform-requests';
import { adminFailure } from './mutation-outcome';
import type { PlatformAuth } from './platform-auth-state';
export interface ProvisionSnapshot {
  readonly pending: boolean;
  readonly uncertain: boolean;
  readonly message: string;
  readonly revision: number;
  readonly result: MessageBoxProvisionWorkspaceResponse | null;
  readonly workspace: MessageBoxWorkspaceLifecycleResponse | null;
}
export class ProvisioningState {
  private input: MessageBoxProvisionWorkspaceRequest | null = null;
  private queued: { key: object; perform: () => Promise<void> } | null = null;
  private generation = 0;
  private readonly listeners = new Set<() => void>();
  private snapshot: ProvisionSnapshot = {
    pending: false,
    uncertain: false,
    message: '',
    revision: 0,
    result: null,
    workspace: null,
  };
  private readonly auth: PlatformAuth;
  constructor(auth: PlatformAuth) {
    this.auth = auth;
  }
  getSnapshot = (): ProvisionSnapshot => this.snapshot;
  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  clear(): void {
    this.generation++;
    if (this.input) this.input.password = '';
    this.input = null;
    this.queued = null;
    this.publish({ pending: false, uncertain: false, message: '', result: null, workspace: null });
  }
  prepare(input: Omit<MessageBoxProvisionWorkspaceRequest, 'intentKey'>): object | null {
    if (this.snapshot.pending || this.input) return null;
    this.publish({ ...this.snapshot, result: null, workspace: null });
    this.input = {
      ...input,
      intentKey: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join(''),
    };
    return this.enqueue(() => this.provision());
  }
  recover(): object | null {
    if (!this.input || !this.snapshot.uncertain) return null;
    return this.enqueue(() => this.provision());
  }
  private async provision() {
    const input = this.input;
    if (!input) throw new HttpFailure('closed');
    const access = this.auth.access();
    const generation = this.generation;
    const result = await provisionWorkspace(access, input);
    this.assertCurrent(generation, access.scope.signal);
    input.password = '';
    this.input = null;
    this.publish({
      ...this.snapshot,
      result,
      uncertain: false,
      message: 'Создание подтверждено сервером. Кабинет активен.',
    });
  }
  inspect(id: string): object | null {
    if (this.input) return null;
    return this.enqueue(async () => {
      this.publish({ ...this.snapshot, workspace: null });
      const access = this.auth.access();
      const generation = this.generation;
      const workspace = await readWorkspace(access, id);
      this.assertCurrent(generation, access.scope.signal);
      this.publish({
        ...this.snapshot,
        workspace,
        message: 'Текущее состояние получено с сервера.',
      });
    });
  }
  change(targetState: 'active' | 'suspended'): object | null {
    if (this.input) return null;
    const current = this.snapshot.workspace;
    if (!current) return null;
    return this.enqueue(async () => {
      this.publish({ ...this.snapshot, workspace: null });
      const access = this.auth.access();
      const generation = this.generation;
      const result = await changeWorkspace(access, current.id, {
        targetState,
        expectedLifecycleRevision: current.lifecycleRevision,
      });
      this.assertCurrent(generation, access.scope.signal);
      this.publish({
        ...this.snapshot,
        workspace: result.workspace,
        message: 'Состояние подтверждено сервером.',
      });
    });
  }
  private assertCurrent(generation: number, signal: AbortSignal) {
    if (
      generation !== this.generation ||
      signal.aborted ||
      signal !== this.auth.access().scope.signal
    )
      throw new HttpFailure('cancelled');
  }
  private enqueue(perform: () => Promise<void>): object | null {
    if (this.snapshot.pending) return null;
    const key = Object.freeze({});
    this.queued = { key, perform };
    this.publish({ ...this.snapshot, pending: true, message: '' });
    return key;
  }
  async execute(key: object): Promise<void> {
    if (this.queued?.key !== key) return;
    const queued = this.queued;
    this.queued = null;
    const generation = this.generation;
    try {
      await queued.perform();
    } catch (error) {
      if (generation !== this.generation) return;
      this.fail(error);
    } finally {
      if (generation === this.generation) this.publish({ ...this.snapshot, pending: false });
    }
  }
  private fail(error: unknown): void {
    if (error instanceof HttpFailure && error.status === 401) {
      this.clear();
      this.auth.close();
      return;
    }
    const outcome = adminFailure(error);
    const uncertain = this.input !== null && outcome.kind === 'uncertain';
    if (!uncertain && this.input) {
      this.input.password = '';
      this.input = null;
    }
    this.publish({ ...this.snapshot, uncertain, message: outcome.message });
  }
  private publish(value: Omit<ProvisionSnapshot, 'revision'>) {
    this.snapshot = Object.freeze({ ...value, revision: this.snapshot.revision + 1 });
    for (const notify of this.listeners) notify();
  }
}

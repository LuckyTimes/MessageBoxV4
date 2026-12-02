import type { QueryClient } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import { copyCommand, writeAdmin } from '../api/requests';
import type {
  AdminAccess,
  AdminCommand,
  AdminOutcome,
  AdminSnapshot,
  TenantAdminProps,
} from './types';

function uncertainFailure(error: HttpFailure): boolean {
  return (
    error.code === 'COMMAND_OUTCOME_UNKNOWN' ||
    ['network', 'protocol', 'cancelled'].includes(error.kind) ||
    (error.status ?? 0) >= 500
  );
}
export function adminReadFailure(error: unknown): string {
  if (error instanceof HttpFailure && error.status === 403) return 'Сервер запретил просмотр.';
  if (error instanceof HttpFailure && error.status === 401) return 'Сессия недействительна.';
  return 'Не удалось загрузить данные. Обновите их вручную.';
}
export function adminFailure(error: unknown): AdminOutcome {
  if (!(error instanceof HttpFailure))
    return {
      kind: 'uncertain',
      message: 'Исход не подтверждён. Проверьте данные без повторной отправки.',
    };
  if (uncertainFailure(error))
    return {
      kind: 'uncertain',
      message: 'Изменение могло сохраниться. Проверьте данные; запрос не повторяется.',
    };
  if (error.status === 409)
    return {
      kind: 'conflict',
      message: 'Изменение отклонено. Обновите данные и проверьте версию и защиту владельца.',
    };
  if (error.status === 401)
    return { kind: 'error', message: 'Сессия недействительна. Данные скрыты.' };
  if (error.status === 403) return { kind: 'error', message: 'Сервер запретил это действие.' };
  if (error.status === 400 || error.status === 422)
    return { kind: 'error', message: 'Проверьте поля и допустимые значения.' };
  if (error.status === 429)
    return { kind: 'error', message: 'Слишком много запросов. Повторите позже вручную.' };
  return { kind: 'error', message: 'Запрос отклонён. Проверьте доступность и текущие данные.' };
}
interface AdminFrame {
  readonly generation: number;
  readonly prefix: readonly unknown[];
  readonly client: QueryClient;
  readonly controller: AbortController;
  readonly access: AdminAccess;
  readonly externalSignal: AbortSignal;
  readonly onAbort: () => void;
  queued: { intent: object; command: AdminCommand } | null;
  unsubscribe: (() => void) | null;
}
interface StartInput extends TenantAdminProps {
  readonly id: string;
  readonly client: QueryClient;
}

/** Holds private one-use commands; query/mutation caches receive no credentials or passwords. */
export class AdminLifetime {
  private readonly listeners = new Set<() => void>();
  private readonly initial: AdminSnapshot = Object.freeze({
    generation: 0,
    active: false,
    closed: false,
    pending: false,
    reconciled: false,
    formRevision: 0,
    outcome: null,
  });
  private snapshot = this.initial;
  private frame: AdminFrame | null = null;
  private generation = 0;

  getSnapshot = (): AdminSnapshot => this.snapshot;
  getServerSnapshot = (): AdminSnapshot => this.initial;
  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  start(input: StartInput): () => void {
    if (this.frame) throw new HttpFailure('closed');
    const controller = new AbortController();
    const generation = ++this.generation;
    const onAbort = () => {
      this.close(generation);
    };
    const frame: AdminFrame = {
      generation,
      controller,
      client: input.client,
      prefix: ['client-admin', input.id, input.scope.identity, generation],
      access: {
        scope: { identity: input.scope.identity, signal: controller.signal },
        csrfToken: input.session.csrfToken,
      },
      externalSignal: input.scope.signal,
      onAbort,
      queued: null,
      unsubscribe: null,
    };
    this.frame = frame;
    frame.unsubscribe = this.watch(frame);
    input.scope.signal.addEventListener('abort', onAbort, { once: true });
    this.publish({
      generation,
      active: true,
      closed: false,
      pending: false,
      reconciled: false,
      formRevision: 0,
      outcome: null,
    });
    if (input.scope.signal.aborted) this.close(generation);
    return () => {
      this.stop(frame);
    };
  }
  access(generation: number): AdminAccess {
    return this.require(generation).access;
  }
  prepare(command: AdminCommand): object | null {
    const frame = this.frame;
    if (!frame || !this.snapshot.active || this.snapshot.pending) return null;
    if (this.snapshot.outcome?.kind === 'uncertain' || this.snapshot.outcome?.kind === 'conflict')
      return null;
    const intent = Object.freeze({});
    const copied = copyCommand(command);
    frame.queued = { intent, command: copied };
    this.publish({ ...this.snapshot, pending: true, reconciled: false, outcome: null });
    return intent;
  }
  async execute(intent: object): Promise<void> {
    const frame = this.frame;
    if (!frame || frame.queued?.intent !== intent) throw new HttpFailure('closed');
    try {
      this.require(frame.generation);
      await this.perform(frame);
      this.require(frame.generation);
      this.publish({
        ...this.snapshot,
        pending: false,
        formRevision: this.snapshot.formRevision + 1,
        outcome: { kind: 'success', message: 'Сервер подтвердил изменение. Обновляем данные.' },
      });
      await frame.client.invalidateQueries({ queryKey: frame.prefix });
    } catch (error) {
      if (this.frame === frame && this.snapshot.active)
        this.publish({
          ...this.snapshot,
          pending: false,
          reconciled: false,
          formRevision: this.snapshot.formRevision + 1,
          outcome: adminFailure(error),
        });
      throw error;
    }
  }
  private async perform(frame: AdminFrame): Promise<void> {
    const command = frame.queued?.command;
    frame.queued = null;
    if (!command) throw new HttpFailure('closed');
    await writeAdmin(frame.access, command);
  }
  refresh(): void {
    const frame = this.frame;
    if (!frame || !this.snapshot.active || this.snapshot.pending) return;
    const outcome = this.snapshot.outcome?.kind === 'uncertain' ? this.snapshot.outcome : null;
    this.publish({
      ...this.snapshot,
      outcome,
      reconciled: false,
      formRevision: this.snapshot.formRevision + 1,
    });
    const revision = this.snapshot.formRevision;
    void frame.client.invalidateQueries({ queryKey: frame.prefix }).then(() => {
      if (
        this.frame !== frame ||
        !this.snapshot.active ||
        this.snapshot.pending ||
        this.snapshot.formRevision !== revision
      )
        return;
      const queries = frame.client
        .getQueryCache()
        .findAll({ queryKey: frame.prefix, type: 'active' });
      const reconciled =
        queries.length > 0 &&
        queries.every(
          (query) => query.state.status === 'success' && query.state.fetchStatus === 'idle',
        );
      this.publish({ ...this.snapshot, reconciled });
    });
  }
  acknowledge(): void {
    if (!this.snapshot.active || this.snapshot.pending || !this.snapshot.reconciled) return;
    this.publish({
      ...this.snapshot,
      outcome: null,
      reconciled: false,
      formRevision: this.snapshot.formRevision + 1,
    });
  }
  private require(generation: number): AdminFrame {
    const frame = this.frame;
    if (frame?.generation !== generation || frame.controller.signal.aborted)
      throw new HttpFailure('cancelled');
    return frame;
  }
  private close(generation: number): void {
    const frame = this.frame;
    if (frame?.generation !== generation) return;
    frame.queued = null;
    frame.controller.abort();
    this.clearCache(frame);
    this.publish({ ...this.snapshot, active: false, closed: true, pending: false, outcome: null });
  }
  private stop(frame: AdminFrame): void {
    if (this.frame !== frame) return;
    this.frame = null;
    frame.queued = null;
    frame.unsubscribe?.();
    frame.unsubscribe = null;
    frame.externalSignal.removeEventListener('abort', frame.onAbort);
    frame.controller.abort();
    this.clearCache(frame);
    this.publish({ ...this.snapshot, active: false, closed: true, pending: false, outcome: null });
  }
  private clearCache(frame: AdminFrame): void {
    void frame.client.cancelQueries({ queryKey: frame.prefix });
    frame.client.removeQueries({ queryKey: frame.prefix });
    const cache = frame.client.getMutationCache();
    for (const mutation of cache.findAll({ mutationKey: frame.prefix })) cache.remove(mutation);
  }
  private watch(frame: AdminFrame): () => void {
    const check = (key: unknown, error: unknown) => {
      if (
        Array.isArray(key) &&
        frame.prefix.every((part, index) => part === key[index]) &&
        error instanceof HttpFailure &&
        error.status === 401
      )
        this.close(frame.generation);
    };
    const query = frame.client.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error')
        check(event.query.queryKey, event.action.error);
    });
    const mutation = frame.client.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error')
        check(event.mutation.options.mutationKey, event.action.error);
    });
    return () => {
      query();
      mutation();
    };
  }
  private publish(snapshot: AdminSnapshot): void {
    this.snapshot = Object.freeze(snapshot);
    for (const notify of this.listeners) notify();
  }
}

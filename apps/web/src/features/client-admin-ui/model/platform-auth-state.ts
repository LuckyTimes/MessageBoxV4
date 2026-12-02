import type {
  MessageBoxPlatformLoginRequest,
  MessageBoxPlatformSessionResponse,
} from '@app/contracts';
import {
  HttpFailure,
  requestPlatformSession,
  requestPlatformBootstrap,
  requestPlatformLogin,
  requestPlatformLogout,
} from '#shared/api';
import type { PlatformAccess } from '../api/platform-requests';
type Session = Extract<MessageBoxPlatformSessionResponse, { state: 'authenticated' }>;
export interface PlatformAuthSnapshot {
  readonly phase: 'restoring' | 'anonymous' | 'authenticated' | 'closed';
  readonly pending: boolean;
  readonly revision: number;
  readonly message: string;
}
export class PlatformAuth {
  private controller = new AbortController();
  private session: Session | null = null;
  private mounted = false;
  private queued: { key: object; input: MessageBoxPlatformLoginRequest } | null = null;
  private readonly listeners = new Set<() => void>();
  private snapshot: PlatformAuthSnapshot = {
    phase: 'restoring',
    pending: false,
    revision: 0,
    message: '',
  };
  getSnapshot = (): PlatformAuthSnapshot => this.snapshot;
  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  start(): () => void {
    this.controller = new AbortController();
    this.mounted = true;
    this.publish({ phase: 'restoring', pending: false, message: '' });
    return () => {
      this.mounted = false;
      this.clear();
    };
  }
  access(): PlatformAccess {
    if (!this.mounted || !this.session || this.controller.signal.aborted)
      throw new HttpFailure('closed');
    return {
      scope: { identity: this.session.principal.sessionId, signal: this.controller.signal },
      csrf: this.session.csrfToken,
    };
  }
  private clear() {
    this.session = null;
    if (this.queued) this.queued.input.password = '';
    this.queued = null;
    this.controller.abort();
  }
  close(message = 'Доступ закрыт. Данные очищены.'): void {
    this.clear();
    this.publish({ phase: 'closed', pending: false, message });
  }
  async restore(): Promise<null> {
    const signal = this.controller.signal;
    try {
      const session = await requestPlatformSession(signal);
      if (!this.mounted || signal.aborted) return null;
      this.session = session.state === 'authenticated' ? session : null;
      this.publish({ phase: session.state, pending: false, message: '' });
    } catch {
      if (this.mounted && !signal.aborted) this.close('Проверка платформенной сессии не удалась.');
    }
    return null;
  }
  prepareLogin(input: MessageBoxPlatformLoginRequest): object | null {
    if (!this.mounted || this.snapshot.pending || this.snapshot.phase !== 'anonymous') return null;
    const key = Object.freeze({});
    this.queued = { key, input: { ...input } };
    this.publish({ ...this.snapshot, pending: true, message: '' });
    return key;
  }
  async login(key: object): Promise<void> {
    if (this.queued?.key !== key) return;
    const input = this.queued.input;
    this.queued = null;
    const signal = this.controller.signal;
    try {
      const bootstrap = await requestPlatformBootstrap(signal);
      const session = await requestPlatformLogin(input, bootstrap.csrfToken, signal);
      if (!this.mounted || signal.aborted) return;
      this.session = session.state === 'authenticated' ? session : null;
      this.publish({
        phase: session.state,
        pending: false,
        message: session.state === 'anonymous' ? 'Вход не подтверждён.' : '',
      });
    } catch {
      if (this.mounted && !signal.aborted)
        this.publish({
          phase: 'anonymous',
          pending: false,
          message: 'Вход не подтверждён. Проверьте данные или сессию.',
        });
    } finally {
      input.password = '';
    }
  }
  async logout(): Promise<void> {
    const access = this.access();
    this.close('Проверяем завершение платформенной сессии…');
    const controller = new AbortController();
    this.controller = controller;
    this.publish({ phase: 'closed', pending: true, message: 'Завершаем сессию…' });
    try {
      await requestPlatformLogout(access.csrf, controller.signal);
      if (this.mounted && this.controller === controller && !controller.signal.aborted)
        this.publish({ phase: 'closed', pending: false, message: 'Выход подтверждён сервером.' });
    } catch {
      if (this.mounted && this.controller === controller && !controller.signal.aborted)
        this.publish({
          phase: 'closed',
          pending: false,
          message: 'Выход не подтверждён. Данные скрыты; проверьте сессию.',
        });
    }
  }
  check(): void {
    if (this.snapshot.pending) return;
    this.clear();
    this.controller = new AbortController();
    this.publish({ phase: 'restoring', pending: false, message: '' });
  }
  private publish(value: Omit<PlatformAuthSnapshot, 'revision'>) {
    this.snapshot = Object.freeze({ ...value, revision: this.snapshot.revision + 1 });
    for (const notify of this.listeners) notify();
  }
}

import type { MessageBoxLocalLoginRequest, MessageBoxLocalSessionResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import type { LocalAuthRequests } from '../api/requests';
import {
  authFailureMessage as safeFailure,
  authMayHaveCommitted as mayHaveCommitted,
} from './auth-state';
import type {
  AuthenticatedLocalSession,
  LoginWorkspaceState,
  LoginWorkspaceCallbacks,
  AuthDisposal,
  AuthPhase as Phase,
} from './auth-state';
export type {
  AuthenticatedLocalSession,
  LoginWorkspaceState,
  LoginWorkspaceCallbacks,
  AuthDisposal,
} from './auth-state';

interface TransitionInput extends LoginWorkspaceCallbacks {
  readonly requests: LocalAuthRequests;
  readonly resume?: AuthDisposal | null;
}
/** One effect-owned auth lane; a disposed lane and its controller are never revived. */
export class AuthTransition {
  private readonly lifetime = new AbortController();
  private readonly listeners = new Set<() => void>();
  private readonly requests: LocalAuthRequests;
  private readonly callbacks: LoginWorkspaceCallbacks;
  private readonly predecessor: Promise<void> | null;
  private epoch = 0;
  private loginEpoch = 0;
  private pending = false;
  private loginSubmitted = false;
  private disposed = false;
  private closeRequested = false;
  private knownSession: AuthenticatedLocalSession | null = null;
  private queued: Readonly<{ intent: object; input: MessageBoxLocalLoginRequest }> | null = null;
  private cancelledIntent: object | null = null;
  private completion: Promise<void> | null = null;
  private disposal: AuthDisposal | null = null;
  private snapshot: LoginWorkspaceState = Object.freeze({
    phase: 'restoring',
    session: null,
    message: null,
    revocation: 'none',
    canLogout: false,
  });

  constructor(input: TransitionInput) {
    this.requests = input.requests;
    this.callbacks = Object.freeze({
      onAuthenticated: input.onAuthenticated,
      onClose: input.onClose,
    });
    this.predecessor = input.resume?.completion ?? null;
    this.closeRequested = input.resume?.closeRequested ?? false;
    if (input.resume?.uncertain) {
      this.change(
        'uncertain',
        'Предыдущий запрос завершился без подтверждения. Проверьте сессию вручную.',
        'unconfirmed',
      );
    }
  }
  getSnapshot = (): LoginWorkspaceState => this.snapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async restore(signal: AbortSignal): Promise<MessageBoxLocalSessionResponse | null> {
    if (this.pending || this.disposed) return null;
    const epoch = ++this.epoch;
    const closed = this.closeKnownSession();
    this.change('restoring');
    try {
      await this.predecessor;
      if (!this.current(epoch)) return null;
      const session = await this.requests.session(AbortSignal.any([signal, this.lifetime.signal]));
      if (!this.current(epoch)) return null;
      if (session.state === 'anonymous') this.change('signed-out');
      else if (this.closeRequested) {
        this.knownSession = this.capture(session);
        this.change(
          'uncertain',
          'Сессия ещё действует. Для выхода требуется отдельное подтверждение.',
          'unconfirmed',
        );
      } else this.accept(session);
      return session;
    } catch (error) {
      if (this.current(epoch)) {
        this.knownSession = null;
        if (!closed) this.callbacks.onClose();
        this.change('error', safeFailure(error));
      }
      return null;
    }
  }
  prepareLogin(input: MessageBoxLocalLoginRequest): object | null {
    if (this.pending || this.disposed || !['signed-out', 'error'].includes(this.snapshot.phase))
      return null;
    const intent = Object.freeze({});
    this.queued = Object.freeze({ intent, input: Object.freeze({ ...input }) });
    this.pending = true;
    this.closeRequested = false;
    this.loginEpoch = ++this.epoch;
    this.knownSession = null;
    this.callbacks.onClose();
    this.change('submitting');
    return intent;
  }
  login(intent: unknown): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (intent === this.cancelledIntent && intent !== null) {
      this.cancelledIntent = null;
      this.pending = false;
      this.change('signed-out');
      return Promise.resolve();
    }
    const queued = this.queued;
    if (!this.pending || !queued || queued.intent !== intent)
      return Promise.reject(new HttpFailure('closed'));
    this.queued = null;
    this.completion = this.executeLogin(queued.input);
    return this.completion;
  }
  requestClose(): 'deferred' | 'logout' | 'closed' {
    if (this.disposed) return 'closed';
    this.closeRequested = true;
    this.epoch += 1;
    this.cancelledIntent = this.queued?.intent ?? null;
    this.queued = null;
    this.callbacks.onClose();
    if (this.pending) {
      this.change('closing', 'Завершаем текущий запрос входа. Данные скрыты.', 'unconfirmed');
      return 'deferred';
    }
    if (this.knownSession) {
      this.pending = true;
      this.change('closing', null, 'unconfirmed');
      return 'logout';
    }
    if (this.snapshot.phase === 'uncertain') {
      this.change('uncertain', 'Исход не подтверждён. Проверьте сессию вручную.', 'unconfirmed');
    } else this.change('signed-out', 'Защищённые данные скрыты.');
    return 'closed';
  }
  logout(): Promise<void> {
    if (!this.pending || !this.closeRequested || this.disposed) return Promise.resolve();
    this.completion = this.completeLogout();
    return this.completion;
  }
  dispose(): AuthDisposal {
    if (this.disposal) return this.disposal;
    this.disposal = Object.freeze({
      uncertain: this.pending || this.snapshot.phase === 'uncertain',
      closeRequested: this.closeRequested,
      completion: this.completion,
    });
    this.disposed = true;
    this.epoch += 1;
    this.lifetime.abort();
    this.knownSession = null;
    this.queued = null;
    this.cancelledIntent = null;
    this.snapshot = Object.freeze({
      phase: 'signed-out',
      session: null,
      message: null,
      revocation: 'unconfirmed',
      canLogout: false,
    });
    this.listeners.clear();
    return this.disposal;
  }

  private async executeLogin(input: MessageBoxLocalLoginRequest): Promise<void> {
    this.loginSubmitted = false;
    try {
      const session = await this.performLogin(input);
      if (!session || this.disposed) return;
      this.knownSession = this.capture(session);
      if (this.closeRequested || this.epoch !== this.loginEpoch) await this.logoutKnown();
      else this.accept(session);
    } catch (error) {
      this.loginFailed(error);
    } finally {
      this.pending = false;
      this.completion = null;
    }
  }
  private async performLogin(
    input: MessageBoxLocalLoginRequest,
  ): Promise<AuthenticatedLocalSession | null> {
    if (!this.loginMayContinue()) return null;
    const bootstrap = await this.requests.bootstrap(this.lifetime.signal);
    if (!this.loginMayContinue()) return null;
    this.loginSubmitted = true;
    const session = await this.requests.login(input, bootstrap.csrfToken, this.lifetime.signal);
    if (this.disposed) return null;
    if (session.state !== 'authenticated') throw new HttpFailure('protocol');
    return session;
  }
  private loginMayContinue(): boolean {
    if (this.disposed) return false;
    if (!this.closeRequested) return true;
    this.change('signed-out');
    return false;
  }
  private loginFailed(error: unknown): void {
    if (this.disposed) return;
    this.callbacks.onClose();
    const uncertain = this.loginSubmitted && mayHaveCommitted(error);
    this.change(
      uncertain ? 'uncertain' : 'error',
      safeFailure(error),
      this.closeRequested ? 'unconfirmed' : 'none',
    );
  }
  private async completeLogout(): Promise<void> {
    try {
      await this.logoutKnown();
    } finally {
      this.pending = false;
      this.completion = null;
    }
  }
  private async logoutKnown(): Promise<void> {
    const session = this.knownSession;
    if (!session) {
      this.change('uncertain', 'Выход не подтверждён.', 'unconfirmed');
      return;
    }
    try {
      await this.requests.logout(session.csrfToken, this.lifetime.signal);
      if (this.disposed) return;
      this.knownSession = null;
      this.change('signed-out', 'Выход подтверждён сервером.', 'confirmed');
    } catch (error) {
      if (!this.disposed) this.change('uncertain', safeFailure(error), 'unconfirmed');
    }
  }
  private closeKnownSession(): boolean {
    const closed = this.knownSession !== null || this.snapshot.session !== null;
    this.knownSession = null;
    if (closed) this.callbacks.onClose();
    return closed;
  }
  private capture(session: AuthenticatedLocalSession): AuthenticatedLocalSession {
    return Object.freeze({ ...session, principal: Object.freeze({ ...session.principal }) });
  }
  private accept(session: AuthenticatedLocalSession): void {
    const current = this.capture(session);
    this.knownSession = current;
    this.callbacks.onAuthenticated(current);
    this.change('ready', null, 'none', current);
  }
  private current(epoch: number): boolean {
    return !this.disposed && this.epoch === epoch;
  }
  private change(
    phase: Phase,
    message: string | null = null,
    revocation: LoginWorkspaceState['revocation'] = 'none',
    session: AuthenticatedLocalSession | null = null,
  ): void {
    if (this.disposed) return;
    this.snapshot = Object.freeze({
      phase,
      message,
      revocation,
      session,
      canLogout: this.knownSession !== null,
    });
    for (const listener of this.listeners) listener();
  }
}

import { useSyncExternalStore } from 'react';
import { MessageBoxCurrentAccessResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import type { AccessScope } from '#shared/api';
import {
  cabinetScope,
  createCabinetRequests,
  exchangeCabinet,
  takeCabinetLaunch,
} from '../api/requests';
import type { CabinetPrincipal, WorkspaceScope } from '../api/requests';
import type { MessageBoxCabinetExchangeRequest } from '@app/contracts';

const confirmationInterval = 5_000;
const freshnessLimit = 20_000;
type EndReason =
  'launch_required' | 'denied' | 'expired' | 'revoked' | 'error' | 'unknown' | 'disposed';
type LogoutState = 'logging_out' | 'logged_out' | 'logout_unknown';
type Requests = ReturnType<typeof createCabinetRequests>;
type Deadline = Readonly<{ wall: number; elapsed: number }>;

function deadlineAt(wall: number): Deadline {
  return { wall, elapsed: performance.now() + (wall - Date.now()) };
}

function remaining(deadline: Deadline): number {
  return Math.min(deadline.wall - Date.now(), deadline.elapsed - performance.now());
}

export type { WorkspaceScope } from '../api/requests';
interface IssuedCabinet {
  workspace: WorkspaceScope;
  principal: CabinetPrincipal;
  expiry: Deadline;
  requests: Requests;
}
export type Projection = Readonly<{
  principal: CabinetPrincipal;
  access: Readonly<MessageBoxCurrentAccessResponse>;
  expiresAt: number;
  scope: WorkspaceScope;
  canDispatch: () => boolean;
}>;
type CabinetState =
  { status: 'loading' | EndReason | LogoutState } | { status: 'ready'; projection: Projection };

export type CabinetSessionOptions = Readonly<{
  // Only the owning page may supply the pair and the authoritative read boundary.
  launch: unknown;
  confirmCurrent: (
    current: () => Promise<MessageBoxCurrentAccessResponse>,
    signal: AbortSignal,
  ) => Promise<unknown>;
  onCleanup?: (scope: AccessScope, reason: EndReason | 'logging_out') => void;
}>;

function exchangeFailure(error: unknown): EndReason {
  if (!(error instanceof HttpFailure)) return 'unknown';
  if (error.status === 410) return 'expired';
  if (error.status === 400 || error.status === 401 || error.status === 403 || error.status === 404)
    return 'denied';
  if (error.kind === 'configuration') return 'error';
  return 'unknown';
}

class CabinetLifecycle {
  private readonly lifetime = new AbortController();
  private readonly listeners = new Set<() => void>();
  private readonly scope: AccessScope = {
    identity: window.crypto.randomUUID(),
    signal: this.lifetime.signal,
  };
  private state: CabinetState = { status: 'loading' };
  private launch: MessageBoxCabinetExchangeRequest | null = null;
  private issued: IssuedCabinet | null = null;
  private confirming = false;
  private confirmed = false;
  private logoutAttempt: AbortController | null = null;
  private started = false;
  private deadline: Deadline = { wall: 0, elapsed: 0 };
  private watchdog: number | undefined;
  private poll: number | undefined;

  private readonly options: Omit<CabinetSessionOptions, 'launch'>;

  constructor(options: Omit<CabinetSessionOptions, 'launch'>, launch: unknown) {
    this.options = options;
    try {
      this.launch = takeCabinetLaunch(launch);
      if (!this.launch) {
        this.finish('launch_required');
        return;
      }
      window.addEventListener('pagehide', this.dispose);
      this.armDeadline(deadlineAt(Date.now() + freshnessLimit));
    } catch {
      this.finish('error');
    }
  }

  readonly getSnapshot = (): CabinetState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (!this.started && !this.scope.signal.aborted) this.start();
    return () => {
      this.listeners.delete(listener);
      // React may synchronously resubscribe during the Strict Mode probe.
      queueMicrotask(() => {
        if (!this.listeners.size) this.dispose();
      });
    };
  };

  readonly dispose = (): void => {
    this.close('disposed');
  };
  readonly revoke = (): void => {
    this.close('revoked');
  };

  readonly logout = async (): Promise<void> => {
    const issued = this.issued;
    if (!issued || this.state.status !== 'ready' || !this.checkDeadline()) return;
    const attempt = new AbortController();
    this.logoutAttempt = attempt;
    this.finish('logging_out');
    if (attempt.signal.aborted) return;
    window.addEventListener('pagehide', this.dispose);
    const timeout = AbortSignal.timeout(
      Math.max(1, Math.min(freshnessLimit, Math.ceil(remaining(issued.expiry)))),
    );
    try {
      await issued.requests.logout({
        identity: this.scope.identity,
        signal: AbortSignal.any([attempt.signal, timeout]),
      });
      if (this.logoutAttempt === attempt) this.publish({ status: 'logged_out' });
    } catch {
      if (this.logoutAttempt === attempt) this.publish({ status: 'logout_unknown' });
    } finally {
      this.logoutAttempt = null;
      window.removeEventListener('pagehide', this.dispose);
    }
  };

  private close(status: 'disposed' | 'revoked'): void {
    if (this.logoutAttempt) {
      this.logoutAttempt.abort();
      this.logoutAttempt = null;
      window.removeEventListener('pagehide', this.dispose);
      this.publish({ status });
      return;
    }
    this.finish(status);
  }

  private start(): void {
    const launch = this.launch;
    if (!launch || !this.checkDeadline()) return;
    this.launch = null;
    this.started = true;
    window.addEventListener('focus', this.refresh);
    document.addEventListener('visibilitychange', this.onVisibility);
    void this.exchange(launch);
  }

  private async exchange(launch: MessageBoxCabinetExchangeRequest): Promise<void> {
    try {
      const result = await exchangeCabinet(launch, this.scope);
      if (!this.checkDeadline()) return;
      if (!result.bearer) {
        this.finish('unknown');
        return;
      }
      const expiresAt = Date.parse(result.expiresAt);
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        this.finish('expired');
        return;
      }
      const requests = createCabinetRequests(result.bearer, this.scope);
      const cabinet = cabinetScope(requests, result.principal, this.revoke);
      this.issued = {
        workspace: { ...this.scope, cabinet },
        principal: Object.freeze(result.principal),
        expiry: deadlineAt(expiresAt),
        requests,
      };
      this.armDeadline(this.deadline);
      this.poll = window.setInterval(this.refresh, confirmationInterval);
      this.refresh();
    } catch (error) {
      this.finish(exchangeFailure(error));
    }
  }

  private readonly refresh = (): void => {
    if (this.checkDeadline() && this.issued && !this.confirming && this.listeners.size) {
      void this.confirm();
    }
  };

  private readonly onVisibility = (): void => {
    if (document.visibilityState === 'visible') this.refresh();
  };

  private async confirm(): Promise<void> {
    this.confirming = true;
    this.confirmed = false;
    const attempt = new AbortController();
    const signal = AbortSignal.any([this.scope.signal, attempt.signal]);
    let pending: Promise<MessageBoxCurrentAccessResponse> | undefined;
    const current = () => {
      if (signal.aborted || !this.issued) return Promise.reject(new HttpFailure('closed'));
      return (pending ??= this.issued.requests.current(signal));
    };
    try {
      const response = await this.options.confirmCurrent(current, signal);
      if (!this.checkDeadline() || !this.issued) return;
      this.acceptConfirmation(this.issued, response);
    } catch (error) {
      if (error instanceof HttpFailure && [401, 403, 404, 410].includes(error.status ?? 0)) {
        this.finish(this.state.status === 'ready' ? 'revoked' : 'denied');
      }
    } finally {
      attempt.abort();
      this.confirming = false;
    }
  }

  private acceptConfirmation(issued: IssuedCabinet, response: unknown): void {
    const access = MessageBoxCurrentAccessResponse.safeParse(response);
    if (!access.success) {
      this.finish('error');
      return;
    }
    const { role, accessRevision } = issued.principal;
    if (access.data.role !== role || access.data.accessRevision !== accessRevision) {
      this.finish('revoked');
      return;
    }
    this.confirmed = true;
    this.armDeadline(deadlineAt(Date.now() + freshnessLimit));
    this.publish({
      status: 'ready',
      projection: {
        principal: issued.principal,
        access: access.data,
        expiresAt: issued.expiry.wall,
        scope: issued.workspace,
        canDispatch: () =>
          this.confirmed &&
          this.listeners.size > 0 &&
          !this.scope.signal.aborted &&
          remaining(this.deadline) > 0 &&
          this.state.status === 'ready' &&
          this.state.projection.access === access.data,
      },
    });
  }

  private armDeadline(limit: Deadline): void {
    const expiry = this.issued?.expiry ?? limit;
    this.deadline = {
      wall: Math.min(limit.wall, expiry.wall),
      elapsed: Math.min(limit.elapsed, expiry.elapsed),
    };
    window.clearTimeout(this.watchdog);
    this.watchdog = window.setTimeout(
      () => {
        if (this.checkDeadline()) this.armDeadline(this.deadline);
      },
      Math.max(0, Math.ceil(remaining(this.deadline))),
    );
  }

  private readonly checkDeadline = (): boolean => {
    if (this.scope.signal.aborted) return false;
    if (remaining(this.deadline) > 0) return true;
    this.finish(this.issued && remaining(this.issued.expiry) <= 0 ? 'expired' : 'unknown');
    return false;
  };

  private finish(status: EndReason | 'logging_out'): void {
    if (this.scope.signal.aborted) return;
    const started = this.started;
    const scope = this.issued?.workspace ?? this.scope;
    this.lifetime.abort();
    this.launch = null;
    this.issued = null;
    window.clearTimeout(this.watchdog);
    window.clearInterval(this.poll);
    window.removeEventListener('pagehide', this.dispose);
    window.removeEventListener('focus', this.refresh);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.publish({ status });
    if (started) this.options.onCleanup?.(scope, status);
  }

  private publish(state: CabinetState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

export type CabinetSession = Pick<
  CabinetLifecycle,
  'getSnapshot' | 'subscribe' | 'dispose' | 'revoke' | 'logout'
>;

export function createCabinetSession({
  launch,
  ...options
}: CabinetSessionOptions): CabinetSession {
  return new CabinetLifecycle(options, launch);
}

export function useCabinetSession(session: CabinetSession): CabinetState {
  return useSyncExternalStore(session.subscribe, session.getSnapshot);
}

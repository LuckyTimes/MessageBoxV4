import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { HttpFailure, type AccessScope } from '#shared/api';

export type FreshnessContext = Readonly<{
  scope: AccessScope;
  contextKey: string;
  expiresAt: number;
}>;

export type FreshnessConfirmation<T> = Readonly<{
  scope: AccessScope;
  contextKey: string;
  data: T;
}>;

export type FreshnessCleanup = 'context-change' | 'watchdog' | 'denied' | 'expired';

export type FreshnessOptions<T> = FreshnessContext &
  Readonly<{
    read: (context: FreshnessContext, signal: AbortSignal) => Promise<FreshnessConfirmation<T>>;
    onCleanup: (reason: FreshnessCleanup) => void;
  }>;

type Status = 'loading' | 'current' | 'stale' | 'denied' | 'expired';

export type FreshnessSnapshot<T> = Readonly<{
  data: T;
  signal: AbortSignal;
  canMutate: () => boolean;
}>;

type State<T> = Readonly<{
  status: Status;
  snapshot: FreshnessSnapshot<T> | null;
  isRefreshing: boolean;
  hasError: boolean;
}>;

export type FreshnessModel<T> = State<T> &
  Readonly<{
    refresh: () => void;
    invalidate: () => void;
    degrade: () => void;
    revoke: () => void;
  }>;

type Deadline = Readonly<{ wall: number; elapsed: number }>;
interface Flight {
  controller: AbortController;
  superseded: boolean;
  needsRead: boolean;
}
type ReadResult<T> = { confirmation: FreshnessConfirmation<T> } | { error: unknown };

const freshnessMs = 20_000;
const maxTimeoutMs = 2_147_483_647;
const initial = {
  status: 'loading',
  snapshot: null,
  isRefreshing: false,
  hasError: false,
} as const;

function deadlineAt(wall: number): Deadline {
  return { wall, elapsed: performance.now() + (wall - Date.now()) };
}

function remaining(deadline: Deadline): number {
  return Math.min(deadline.wall - Date.now(), deadline.elapsed - performance.now());
}

function isDenial(error: unknown): boolean {
  return error instanceof HttpFailure && (error.status === 401 || error.status === 403);
}

class FreshnessLifetime<T> {
  private readonly listeners = new Set<() => void>();
  private callbacks: Pick<FreshnessOptions<T>, 'read' | 'onCleanup'> | null = null;
  private state: State<T> = initial;
  private authDeadline: Deadline | null = null;
  private deadline: Deadline | null = null;
  private timer?: number;
  private flight: Flight | null = null;
  private projection: AbortController | null = null;

  private readonly context: FreshnessContext;

  constructor(context: FreshnessContext) {
    this.context = context;
  }

  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };

  getSnapshot = (): State<T> => this.state;
  getServerSnapshot = (): State<T> => initial;

  configure(callbacks: Pick<FreshnessOptions<T>, 'read' | 'onCleanup'>): void {
    this.callbacks = callbacks;
  }

  start(): () => void {
    const { scope, expiresAt } = this.context;
    this.state = initial;
    this.authDeadline = deadlineAt(Number.isFinite(expiresAt) ? expiresAt : 0);
    scope.signal.addEventListener('abort', this.revoke, { once: true });
    document.addEventListener('visibilitychange', this.checkClock);
    window.addEventListener('pageshow', this.checkClock);
    window.addEventListener('focus', this.checkClock);
    this.refresh();
    return () => {
      scope.signal.removeEventListener('abort', this.revoke);
      document.removeEventListener('visibilitychange', this.checkClock);
      window.removeEventListener('pageshow', this.checkClock);
      window.removeEventListener('focus', this.checkClock);
      this.close('context-change');
    };
  }

  refresh = (): void => {
    if (!this.checkClock() || this.flight || !this.callbacks) return;
    const flight = { controller: new AbortController(), superseded: false, needsRead: false };
    this.flight = flight;
    // An empty view still bounds the lifetime of an unconfirmed read.
    this.deadline ??= deadlineAt(Date.now() + freshnessMs);
    this.armTimer();
    const status = this.state.status === 'loading' ? 'loading' : 'stale';
    this.update({ ...this.state, status, isRefreshing: true, hasError: false });
    void this.read(flight, this.callbacks.read);
  };

  invalidate = (): void => {
    if (!this.checkClock()) return;
    if (this.flight) {
      this.flight.needsRead = true;
      this.markStale();
      return;
    }
    this.refresh();
  };

  degrade = (): void => {
    if (!this.checkClock()) return;
    if (this.flight) {
      this.flight.superseded = true;
      this.flight.needsRead = false;
    }
    this.markStale();
  };

  revoke = (): void => {
    this.close('denied');
  };

  private markStale(): void {
    if (this.state.status === 'current') this.update({ ...this.state, status: 'stale' });
  }

  private async read(flight: Flight, read: FreshnessOptions<T>['read']): Promise<void> {
    let result: ReadResult<T>;
    try {
      result = { confirmation: await read(this.context, flight.controller.signal) };
    } catch (error) {
      result = { error };
    }
    this.finish(flight, result);
  }

  private finish(flight: Flight, result: ReadResult<T>): void {
    if (this.flight !== flight || !this.checkClock() || this.flight !== flight) return;
    this.flight = null;
    if ('error' in result && isDenial(result.error)) {
      this.revoke();
    } else if (flight.needsRead) {
      // A hint delivered after the read began may be absent from its snapshot.
      this.refresh();
    } else if (flight.superseded) {
      this.update({ ...this.state, status: 'stale', isRefreshing: false });
    } else if ('confirmation' in result && this.matches(result.confirmation)) {
      this.confirm(result.confirmation.data);
    } else {
      this.update({ ...this.state, status: 'stale', isRefreshing: false, hasError: true });
    }
  }

  private matches({ scope, contextKey }: FreshnessConfirmation<T>): boolean {
    return scope === this.context.scope && contextKey === this.context.contextKey;
  }

  private confirm(data: T): void {
    this.deadline = deadlineAt(Date.now() + freshnessMs);
    this.projection ??= new AbortController();
    const snapshot: FreshnessSnapshot<T> = {
      data,
      signal: this.projection.signal,
      canMutate: () => {
        return (
          this.checkClock() && this.state.status === 'current' && this.state.snapshot === snapshot
        );
      },
    };
    this.armTimer();
    this.update({ status: 'current', snapshot, isRefreshing: false, hasError: false });
  }

  private readonly checkClock = (): boolean => {
    if (!this.authDeadline) return false;
    if (this.context.scope.signal.aborted) {
      this.revoke();
      return false;
    }
    if (remaining(this.authDeadline) <= 0) {
      this.close('expired');
      return false;
    }
    if (this.deadline && remaining(this.deadline) <= 0) {
      this.mask('watchdog', 'stale');
    }
    return this.armTimer();
  };

  private armTimer(): boolean {
    window.clearTimeout(this.timer);
    if (!this.authDeadline) return false;
    const untilAuthExpiry = remaining(this.authDeadline);
    const untilWatchdog = this.deadline ? remaining(this.deadline) : Infinity;
    const delay = Math.min(untilWatchdog, untilAuthExpiry, maxTimeoutMs);
    this.timer = window.setTimeout(this.checkClock, Math.max(0, delay));
    return true;
  }

  private close(reason: Exclude<FreshnessCleanup, 'watchdog'>): void {
    if (!this.authDeadline) return;
    this.authDeadline = null;
    window.clearTimeout(this.timer);
    this.mask(reason, reason === 'context-change' ? 'denied' : reason);
  }

  private mask(reason: FreshnessCleanup, status: Status): void {
    const flight = this.flight;
    const projection = this.projection;
    this.flight = null;
    this.projection = null;
    this.deadline = null;
    this.update({ ...initial, status, hasError: reason === 'watchdog' && this.state.hasError });
    flight?.controller.abort();
    projection?.abort(reason === 'watchdog' ? new DOMException(reason, 'AbortError') : undefined);
    this.callbacks?.onCleanup(reason);
  }

  private update(state: State<T>): void {
    this.state = state;
    for (const notify of this.listeners) notify();
  }
}

export function useFreshness<T>({
  scope,
  contextKey,
  expiresAt,
  read,
  onCleanup,
}: FreshnessOptions<T>): FreshnessModel<T> {
  const lifetime = useMemo(
    () => new FreshnessLifetime<T>({ scope, contextKey, expiresAt }),
    [scope, contextKey, expiresAt],
  );
  const state = useSyncExternalStore(
    lifetime.subscribe,
    lifetime.getSnapshot,
    lifetime.getServerSnapshot,
  );
  useLayoutEffect(() => {
    lifetime.configure({ read, onCleanup });
  }, [lifetime, read, onCleanup]);
  useLayoutEffect(() => lifetime.start(), [lifetime]);
  return {
    ...state,
    refresh: lifetime.refresh,
    invalidate: lifetime.invalidate,
    degrade: lifetime.degrade,
    revoke: lifetime.revoke,
  };
}

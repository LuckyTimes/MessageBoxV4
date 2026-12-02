import { QueryClient } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import { AccessContext } from './providers';

export interface CabinetSnapshot {
  readonly generation: number;
  readonly authClient: QueryClient | null;
  readonly context: AccessContext | null;
  readonly session: AuthenticatedLocalSession | null;
}
interface CabinetFrame {
  generation: number;
  authClient: QueryClient;
  unsubscribe: (() => void) | null;
  context: AccessContext | null;
  session: AuthenticatedLocalSession | null;
}

/** Owns cancellation/cache resources; never represents a server permission. */
export class CabinetLifetime {
  private readonly listeners = new Set<() => void>();
  private readonly initial: CabinetSnapshot = Object.freeze({
    generation: 0,
    authClient: null,
    context: null,
    session: null,
  });
  private snapshot = this.initial;
  private active: CabinetFrame | null = null;
  private generation = 0;

  getSnapshot = (): CabinetSnapshot => this.snapshot;
  getServerSnapshot = (): CabinetSnapshot => this.initial;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  start(): () => void {
    if (this.active) throw new Error('Cabinet lifetime is already active.');
    const frame: CabinetFrame = {
      generation: ++this.generation,
      authClient: new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      }),
      context: null,
      session: null,
      unsubscribe: null,
    };
    this.active = frame;
    this.publish(frame);
    return () => {
      this.stop(frame);
    };
  }
  authenticated(generation: number, session: AuthenticatedLocalSession): void {
    const frame = this.active;
    if (frame?.generation !== generation) return;
    this.close(generation);
    const principal = session.principal;
    const identity = JSON.stringify([
      principal.tenantId,
      principal.userId,
      principal.membershipId,
      principal.sessionId,
      principal.membershipRevision,
      principal.credentialRevision,
      principal.authRevision,
      frame.generation,
      ++this.generation,
    ]);
    const context = new AccessContext(identity);
    frame.context = context;
    frame.session = Object.freeze({
      ...session,
      principal: Object.freeze({ ...session.principal }),
    });
    frame.unsubscribe = this.watch(frame, context);
    context.scope.signal.addEventListener(
      'abort',
      () => {
        this.retired(frame, context);
      },
      {
        once: true,
      },
    );
    this.publish(frame);
  }
  close(generation: number): void {
    const frame = this.active;
    if (frame?.generation !== generation) return;
    const old = frame.context;
    frame.unsubscribe?.();
    frame.unsubscribe = null;
    frame.context = null;
    frame.session = null;
    old?.retire();
    this.publish(frame);
  }
  private watch(frame: CabinetFrame, context: AccessContext): () => void {
    const queries = context.queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error')
        this.failed(frame, context, event.action.error);
    });
    const mutations = context.queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error')
        this.failed(frame, context, event.action.error);
    });
    return () => {
      queries();
      mutations();
    };
  }
  private failed(frame: CabinetFrame, context: AccessContext, error: unknown): void {
    if (error instanceof HttpFailure && error.status === 401) this.retired(frame, context);
  }
  private retired(frame: CabinetFrame, context: AccessContext): void {
    if (this.active !== frame || frame.context !== context) return;
    frame.unsubscribe?.();
    frame.unsubscribe = null;
    frame.context = null;
    frame.session = null;
    context.retire();
    const oldAuth = frame.authClient;
    frame.generation = ++this.generation;
    frame.authClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    void oldAuth.cancelQueries();
    oldAuth.clear();
    this.publish(frame);
  }
  private stop(frame: CabinetFrame): void {
    if (this.active !== frame) return;
    this.active = null;
    frame.unsubscribe?.();
    frame.unsubscribe = null;
    frame.context?.retire();
    frame.context = null;
    frame.session = null;
    void frame.authClient.cancelQueries();
    frame.authClient.clear();
    this.snapshot = Object.freeze({
      generation: frame.generation,
      authClient: null,
      context: null,
      session: null,
    });
    this.notify();
  }
  private publish(frame: CabinetFrame): void {
    if (
      this.snapshot.generation === frame.generation &&
      this.snapshot.authClient === frame.authClient &&
      this.snapshot.context === frame.context &&
      this.snapshot.session === frame.session
    )
      return;
    this.snapshot = Object.freeze({
      generation: frame.generation,
      authClient: frame.authClient,
      context: frame.context,
      session: frame.session,
    });
    this.notify();
  }
  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

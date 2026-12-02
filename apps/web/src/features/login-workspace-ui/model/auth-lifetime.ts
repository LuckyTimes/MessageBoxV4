import type { QueryClient } from '@tanstack/react-query';
import type { MessageBoxLocalLoginRequest } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import type { LocalAuthRequests } from '../api/requests';
import { AuthTransition } from './auth-transition';
import type {
  AuthDisposal,
  AuthenticatedLocalSession,
  LoginWorkspaceCallbacks,
  LoginWorkspaceState,
} from './auth-state';

export interface AuthLifetimeSnapshot {
  readonly generation: number;
  readonly mounted: boolean;
  readonly state: LoginWorkspaceState;
}
interface StartInput {
  readonly id: string;
  readonly queryClient: QueryClient;
  readonly requests: LocalAuthRequests;
}
interface AuthFrame {
  readonly generation: number;
  readonly id: string;
  readonly queryClient: QueryClient;
  readonly lane: AuthTransition;
  readonly unsubscribe: () => void;
}

/** Resource-free until commit; each setup owns a fresh, disposable auth lane. */
export class AuthLifetime {
  private readonly listeners = new Set<() => void>();
  private readonly owners = new WeakMap<object, AuthTransition>();
  private readonly initialSnapshot: AuthLifetimeSnapshot = Object.freeze({
    generation: 0,
    mounted: false,
    state: Object.freeze({
      phase: 'restoring',
      session: null,
      message: null,
      revocation: 'none',
      canLogout: false,
    }),
  });
  private snapshot = this.initialSnapshot;
  private active: AuthFrame | null = null;
  private callbacks: LoginWorkspaceCallbacks | null = null;
  private resume: AuthDisposal | null = null;
  private generation = 0;

  getSnapshot = (): AuthLifetimeSnapshot => this.snapshot;
  getServerSnapshot = (): AuthLifetimeSnapshot => this.initialSnapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  setCallbacks(callbacks: LoginWorkspaceCallbacks): void {
    this.callbacks = callbacks;
  }
  start(input: StartInput): () => void {
    if (this.active || !this.callbacks) throw new HttpFailure('closed');
    const generation = ++this.generation;
    const lane = new AuthTransition({
      requests: input.requests,
      resume: this.resume,
      onAuthenticated: (session) => {
        this.authenticated(generation, session);
      },
      onClose: () => {
        this.closed(generation);
      },
    });
    const unsubscribe = lane.subscribe(() => {
      this.changed(generation);
    });
    const frame: AuthFrame = {
      generation,
      id: input.id,
      queryClient: input.queryClient,
      lane,
      unsubscribe,
    };
    this.active = frame;
    this.publish(generation, true, lane.getSnapshot());
    return () => {
      this.stop(frame);
    };
  }
  async restore(generation: number, signal: AbortSignal): Promise<null> {
    const frame = this.active;
    if (frame?.generation !== generation) throw new HttpFailure('closed');
    await frame.lane.restore(signal);
    return null;
  }
  prepareLogin(input: MessageBoxLocalLoginRequest): object | null {
    const lane = this.active?.lane;
    const intent = lane?.prepareLogin(input);
    if (!lane || !intent) return null;
    this.owners.set(intent, lane);
    return intent;
  }
  login(intent: object): Promise<void> {
    return this.takeOwner(intent).login(intent);
  }
  requestClose(): object | null {
    const frame = this.active;
    if (!frame) return null;
    const action = frame.lane.requestClose();
    frame.queryClient.removeQueries({ queryKey: ['local-auth', frame.id, frame.generation] });
    if (action !== 'logout') return null;
    const intent = Object.freeze({});
    this.owners.set(intent, frame.lane);
    return intent;
  }
  logout(intent: object): Promise<void> {
    return this.takeOwner(intent).logout();
  }
  private takeOwner(intent: object): AuthTransition {
    const lane = this.owners.get(intent);
    if (!lane) throw new HttpFailure('closed');
    this.owners.delete(intent);
    return lane;
  }
  private authenticated(generation: number, session: AuthenticatedLocalSession): void {
    if (this.active?.generation !== generation) return;
    this.callbacks?.onAuthenticated(session);
  }
  private closed(generation: number): void {
    if (this.active?.generation !== generation) return;
    this.callbacks?.onClose();
  }
  private changed(generation: number): void {
    const frame = this.active;
    if (frame?.generation !== generation) return;
    this.publish(generation, true, frame.lane.getSnapshot());
  }
  private stop(frame: AuthFrame): void {
    if (this.active !== frame) return;
    this.active = null;
    this.resume = frame.lane.dispose();
    frame.unsubscribe();
    frame.queryClient.removeQueries({ queryKey: ['local-auth', frame.id, frame.generation] });
    this.callbacks?.onClose();
    this.publish(frame.generation, false, frame.lane.getSnapshot());
  }
  private publish(generation: number, mounted: boolean, state: LoginWorkspaceState): void {
    if (
      this.snapshot.generation === generation &&
      this.snapshot.mounted === mounted &&
      this.snapshot.state === state
    )
      return;
    this.snapshot = Object.freeze({ generation, mounted, state });
    for (const listener of this.listeners) listener();
  }
}

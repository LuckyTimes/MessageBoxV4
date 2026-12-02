import type { MessageBoxDialogExchangeRequest } from '@app/contracts';
import {
  checkDialogSnapshot,
  classifyDialogRead,
  createDialogScope,
  dialogTransferTargets,
  openDialogTransport,
  prepareDialogLaunch,
} from '../api/requests';
import type {
  DialogAuthority,
  DialogReadFailure,
  DialogScope,
  DialogSnapshot,
  DialogTransport,
} from '../api/requests';

type Status = 'loading' | 'ready' | 'stale' | 'denied' | 'expired' | 'error';
type CloseStatus = Extract<Status, 'denied' | 'expired' | 'error'>;
type CleanupReason = 'scope-change' | 'conflict' | 'watchdog' | 'denied' | 'expired' | 'unmount';
type Deadline = Readonly<{ wall: number; elapsed: number }>;

export type { DialogScope } from '../api/requests';

export type DialogProjection = Readonly<{
  scope: DialogScope;
  data: DialogSnapshot;
  expiresAt: number;
  canDispatch: () => boolean;
  transferTargets: DialogSnapshot['targets'];
  transfer: (targetGroupId: string) => boolean;
}>;

export type DialogCleanup = (
  event: Readonly<{ scope: DialogScope; reason: CleanupReason }>,
) => void;
type TransferNotice = 'pending' | 'uncertain' | 'rejected' | 'transferred' | 'revoked' | 'updated';

export type DialogIframeModel = Readonly<{
  status: Status;
  projection: DialogProjection | null;
  transferNotice: TransferNotice | null;
  refresh: () => void;
}>;

const initial = { status: 'loading', projection: null, transferNotice: null } as const;
const pollMs = 5_000;
const watchdogMs = 20_000;

function deadlineAt(wall: number, current?: Deadline | null): Deadline {
  const elapsed = performance.now() + (wall - Date.now());
  return current
    ? { wall: Math.min(current.wall, wall), elapsed: Math.min(current.elapsed, elapsed) }
    : { wall, elapsed };
}

function remaining(deadline: Deadline | null): number {
  return deadline
    ? Math.min(deadline.wall - Date.now(), deadline.elapsed - performance.now())
    : Infinity;
}

export class DialogIframeSession {
  private readonly listeners = new Set<() => void>();
  private state: Omit<DialogIframeModel, 'refresh'> = initial;
  private launch: MessageBoxDialogExchangeRequest | null;
  private readonly entry: 'url' | 'scrubbed';
  private attachment = 0;
  private attached = false;
  private terminal = false;
  private epoch: AbortController | null = null;
  private transport: DialogTransport | null = null;
  private authority: DialogAuthority | null = null;
  private projectionScope: ReturnType<typeof createDialogScope> | null = null;
  private flight: AbortController | null = null;
  private minimumRevision = 0;
  private expiry: Deadline | null = null;
  private confirmation: Deadline | null = null;
  private timer?: number;
  private poll?: number;
  private onCleanup: DialogCleanup | undefined;

  constructor(launch: MessageBoxDialogExchangeRequest | null, entry: 'url' | 'scrubbed') {
    this.launch = launch;
    this.entry = entry;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): typeof this.state => this.state;
  getServerSnapshot = (): typeof this.state => initial;

  configure(onCleanup: DialogCleanup | undefined): void {
    this.onCleanup = onCleanup;
  }

  attach(): () => void {
    const attachment = ++this.attachment;
    this.attached = true;
    if (attachment === 1 && !prepareDialogLaunch(this.launch, this.entry === 'scrubbed'))
      this.close('error');
    queueMicrotask(() => {
      if (this.attached && this.attachment === attachment && !this.terminal && !this.epoch)
        void this.start();
    });
    return () => {
      if (this.attachment !== attachment) return;
      this.attached = false;
      // React may replay layout effects after an exchange has already started.
      queueMicrotask(() => {
        if (!this.attached) this.close('denied', 'unmount');
      });
    };
  }

  refresh = (): void => {
    if (!this.checkClock() || !this.transport || this.flight) return;
    const flight = new AbortController();
    this.flight = flight;
    void this.read(this.transport, flight);
  };

  revoke = (): void => {
    this.close('denied');
  };

  private async start(): Promise<void> {
    const launch = this.launch;
    this.launch = null;
    if (!launch) return;
    const epoch = new AbortController();
    this.epoch = epoch;
    this.confirmation = deadlineAt(Date.now() + watchdogMs);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pageshow', this.refresh);
    window.addEventListener('pagehide', this.revoke);
    window.addEventListener('focus', this.refresh);
    this.armTimer();
    try {
      const transport = await openDialogTransport(launch, epoch.signal);
      if (this.epoch !== epoch || !this.checkClock()) return;
      this.transport = transport;
      this.authority = transport.authority;
      this.expiry = deadlineAt(Date.parse(transport.authority.expiresAt));
      this.poll = window.setInterval(this.refresh, pollMs);
      this.refresh();
    } catch {
      if (this.epoch === epoch) this.close('error');
    }
  }

  private async read(transport: DialogTransport, flight: AbortController): Promise<void> {
    let snapshot: DialogSnapshot;
    try {
      snapshot = await transport.snapshot(flight.signal);
    } catch (error) {
      if (this.finishFlight(flight)) this.rejectRead(classifyDialogRead(error));
      return;
    }
    if (this.finishFlight(flight)) this.confirm(snapshot);
  }

  private finishFlight(flight: AbortController): boolean {
    if (this.flight !== flight || !this.checkClock() || flight.signal.aborted) return false;
    this.flight = null;
    return true;
  }

  private rejectRead(status: DialogReadFailure): void {
    if (status === 'denied' || status === 'expired') this.close(status);
    else if (status === 'conflict') this.mask('conflict', 'stale');
    else this.update({ ...this.state, status });
  }

  private confirm(snapshot: DialogSnapshot): void {
    const snapshotStatus = checkDialogSnapshot(this.authority, snapshot, this.minimumRevision);
    if (snapshotStatus === 'stale' || snapshotStatus === 'conflict') {
      this.rejectRead(snapshotStatus);
      return;
    }
    this.minimumRevision = 0;
    this.expiry = deadlineAt(Date.parse(snapshot.expiresAt), this.expiry);
    if (!this.checkClock()) return;
    const { subjectId, scopeRevision, expiresAt } = snapshot;
    this.authority = { subjectId, scopeRevision, expiresAt };
    if (snapshotStatus === 'advanced') this.mask('scope-change', 'stale');
    if (!this.epoch) return;
    this.confirmation = deadlineAt(Date.now() + watchdogMs);
    this.show(snapshot, this.expiry.wall);
  }

  private show(snapshot: DialogSnapshot, expiresAt: number): void {
    this.projectionScope ??= createDialogScope(snapshot);
    const projection: DialogProjection = {
      scope: this.projectionScope.scope,
      data: snapshot,
      expiresAt,
      transferTargets: dialogTransferTargets(snapshot),
      transfer: (id) => this.startTransfer(projection, id),
      canDispatch: () =>
        this.checkClock() &&
        !this.flight &&
        this.state.status === 'ready' &&
        this.state.projection === projection,
    };
    this.armTimer();
    const notice = this.state.transferNotice;
    this.update({
      status: 'ready',
      projection,
      transferNotice: notice === 'uncertain' ? 'updated' : notice,
    });
  }

  private startTransfer(projection: DialogProjection, id: string): boolean {
    const transport = this.transport;
    if (!transport || !this.checkClock() || this.state.status !== 'ready') return false;
    if (this.state.projection !== projection || this.state.transferNotice === 'pending')
      return false;
    if (!projection.transferTargets.some((target) => target.id === id)) return false;
    const flight = new AbortController();
    // Supersede a poll in progress. The server checks the exact snapshot revision again.
    this.flight?.abort();
    this.flight = flight;
    this.minimumRevision = projection.scope.scopeRevision + 1;
    this.update({ ...this.state, transferNotice: 'pending' });
    void this.finishTransfer(transport.transfer(projection.data, id, flight.signal), flight);
    return true;
  }

  private async finishTransfer(
    result: ReturnType<DialogTransport['transfer']>,
    flight: AbortController,
  ): Promise<void> {
    const outcome = await result;
    if (!this.finishFlight(flight)) return;
    if (outcome.kind === 'access-revoked') {
      this.close('denied', 'denied', 'revoked');
      return;
    }
    if (outcome.kind === 'rejected') this.minimumRevision = 0;
    if ('scopeRevision' in outcome) this.minimumRevision = outcome.scopeRevision;
    this.mask(outcome.kind === 'transferred' ? 'scope-change' : 'conflict', 'stale', outcome.kind);
    this.refresh();
  }

  private readonly onVisibility = (): void => {
    if (document.visibilityState === 'visible') this.refresh();
    else this.checkClock();
  };

  private readonly checkClock = (): boolean => {
    if (!this.attached || !this.epoch) return false;
    if (remaining(this.expiry) <= 0) {
      this.close('expired');
      return false;
    }
    if (remaining(this.confirmation) <= 0) {
      if (!this.transport) {
        this.close('error');
        return false;
      }
      this.confirmation = null;
      this.mask('watchdog', 'stale');
      this.armTimer();
    }
    return !this.terminal;
  };

  private armTimer(): void {
    window.clearTimeout(this.timer);
    if (!this.epoch) return;
    const delay = Math.min(remaining(this.expiry), remaining(this.confirmation));
    if (!Number.isFinite(delay)) return;
    this.timer = window.setTimeout(
      () => {
        if (this.checkClock()) this.armTimer();
      },
      Math.max(0, Math.min(delay, 2_147_483_647)),
    );
  }

  private close(
    status: CloseStatus,
    reason: CleanupReason = status === 'error' ? 'unmount' : status,
    notice = this.state.transferNotice,
  ): void {
    if (this.terminal) return;
    this.terminal = true;
    const epoch = this.epoch;
    this.epoch = null;
    this.launch = null;
    this.transport = null;
    this.authority = null;
    window.clearTimeout(this.timer);
    window.clearInterval(this.poll);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pageshow', this.refresh);
    window.removeEventListener('pagehide', this.revoke);
    window.removeEventListener('focus', this.refresh);
    epoch?.abort();
    this.mask(reason, status, notice);
    this.onCleanup = undefined;
  }

  private mask(reason: CleanupReason, status: Status, notice = this.state.transferNotice): void {
    const released = this.projectionScope;
    const flight = this.flight;
    this.projectionScope = null;
    this.flight = null;
    this.update({
      status,
      projection: null,
      transferNotice: notice === 'pending' ? 'uncertain' : notice,
    });
    flight?.abort();
    if (!released) return;
    released.controller.abort();
    this.onCleanup?.({ scope: released.scope, reason });
  }

  private update(state: typeof this.state): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

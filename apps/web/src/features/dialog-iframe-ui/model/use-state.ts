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
  DialogScopeChange,
  DialogSnapshot,
  DialogTransport,
} from '../api/requests';

import { deadlineAt, initialDialogState, pollMs, remaining, watchdogMs } from './projection';
import type {
  CleanupReason,
  CloseStatus,
  Deadline,
  DialogCleanup,
  DialogIframeModel,
  DialogProjection,
  Status,
} from './projection';

export type { DialogScope } from '../api/requests';
export type { DialogCleanup, DialogIframeModel, DialogProjection } from './projection';

export class DialogIframeSession {
  private readonly listeners = new Set<() => void>();
  private state: Omit<DialogIframeModel, 'refresh'> = initialDialogState;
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
  private mutationFlight: AbortController | null = null;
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
  getServerSnapshot = (): typeof this.state => initialDialogState;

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
    void this.readSnapshot();
  };

  readSnapshot(projection?: DialogProjection, next?: DialogScopeChange): Promise<void> | undefined {
    if (projection && this.state.projection !== projection) return;
    if (projection && next) this.authority = { ...next, expiresAt: projection.data.expiresAt };
    if (projection) this.mask(next ? 'scope-change' : 'conflict', 'stale', 'uncertain');
    if (!this.checkClock() || !this.transport || this.flight) return;
    const flight = new AbortController();
    this.flight = flight;
    return this.read(this.transport, flight);
  }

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
    const options = { signal: epoch.signal };
    document.addEventListener('visibilitychange', this.onVisibility, options);
    window.addEventListener('pageshow', this.refresh, options);
    window.addEventListener('pagehide', this.revoke, options);
    window.addEventListener('focus', this.refresh, options);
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

  rejectRead(status: DialogReadFailure): void {
    if (status === 'denied' || status === 'expired') this.close(status);
    else if (status === 'conflict') this.mask('conflict', 'stale');
    else this.update({ ...this.state, status });
  }

  private confirm(snapshot: DialogSnapshot): void {
    const before = this.state.projection?.data ?? this.authority;
    const snapshotStatus = checkDialogSnapshot(before, snapshot, this.minimumRevision);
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
    if (!this.transport) return;
    this.projectionScope ??= createDialogScope(snapshot);
    const projection: DialogProjection = {
      scope: this.projectionScope.scope,
      data: snapshot,
      credentials: this.transport.credentials,
      expiresAt,
      transferTargets: dialogTransferTargets(snapshot),
      beginVoice: () => this.beginMutation(projection),
      transfer: (id) => this.startTransfer(projection, id),
      canDispatch: () =>
        this.checkClock() &&
        !this.flight &&
        this.state.status === 'ready' &&
        this.state.projection === projection,
    };
    this.armTimer();
    const notice = this.state.transferNotice;
    const transferNotice = notice === 'uncertain' ? 'updated' : notice;
    this.update({ status: 'ready', projection, transferNotice });
  }

  private beginCommand(projection: DialogProjection): AbortController | null {
    if (
      !this.checkClock() ||
      this.state.status !== 'ready' ||
      this.state.projection !== projection ||
      this.state.transferNotice === 'pending' ||
      this.mutationFlight
    )
      return null;
    // Polls and commands acquire overlapping authority locks.
    this.flight?.abort();
    const flight = new AbortController();
    this.flight = flight;
    return flight;
  }

  beginMutation(projection: DialogProjection): ReturnType<DialogProjection['beginVoice']> {
    const flight = this.beginCommand(projection);
    if (!flight) return null;
    this.mutationFlight = flight;
    return {
      signal: flight.signal,
      finish: () => {
        if (this.finishFlight(flight)) this.mutationFlight = null;
      },
    };
  }

  private startTransfer(projection: DialogProjection, id: string): boolean {
    const transport = this.transport;
    if (!transport || !projection.transferTargets.some((target) => target.id === id)) return false;
    const flight = this.beginCommand(projection);
    if (!flight) return false;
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
    epoch?.abort();
    this.mask(reason, status, notice);
    this.onCleanup = undefined;
  }

  private mask(reason: CleanupReason, status: Status, notice = this.state.transferNotice): void {
    const released = this.projectionScope;
    const flight = this.flight;
    this.projectionScope = null;
    this.flight = null;
    this.mutationFlight = null;
    const transferNotice = notice === 'pending' ? 'uncertain' : notice;
    this.update({ status, projection: null, transferNotice });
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

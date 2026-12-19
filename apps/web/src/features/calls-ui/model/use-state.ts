import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import {
  canOperate,
  afterCommand,
  emptyProjection,
  allowsAction,
  needsMicrophone,
  nextCallRenewalAt,
  sameLease,
  sendCallCommand,
  requireCurrentRevision,
  isValidCallContext,
  lostCallAccess,
  readCalls,
  type CallProjection,
  type Action,
  type CallBinding,
  type CallRecord,
  type Direction,
} from '../api/requests';

import {
  canUseMicrophone,
  openCallMicrophone,
  microphoneFailure,
  watchBrowser,
  type Capture,
} from './browser-call-audio';
export type Snapshot = CallProjection &
  Readonly<{
    ready: boolean;
    micMuted: boolean;
    closed: boolean;
    busy: 'mic' | 'command' | null;
    uncertain: boolean;
    notice: string;
  }>;
const initial: Snapshot = {
  ...emptyProjection,
  ready: false,
  micMuted: false,
  closed: false,
  busy: null,
  uncertain: false,
  notice: '',
};
const renewMs = 5000;
class CallConsole {
  private snapshot = initial;
  private readonly listeners = new Set<() => void>();
  private life: AbortController | null = null;
  private pending: { controller: AbortController; mediaCall: CallRecord | undefined } | null = null;
  private capture: Capture | null = null;
  private uncertainRequest: { call: CallRecord | null } | null = null;
  private restartPoll?: () => void;
  private cutoff: ReturnType<typeof setTimeout> | undefined;
  private renewal: ReturnType<typeof setTimeout> | undefined;

  private readonly binding: CallBinding;
  constructor(binding: CallBinding) {
    this.binding = binding;
  }

  readonly getSnapshot = () => this.snapshot;
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  mount(): () => void {
    const life = new AbortController();
    this.life = life;
    this.uncertainRequest = null;
    this.publish(initial);
    const { scope, signal, context } = this.binding;
    const close = this.close;
    scope.signal.addEventListener('abort', close, { signal: life.signal });
    signal.addEventListener('abort', close, { signal: life.signal });
    if (scope.signal.aborted || signal.aborted || !isValidCallContext(context)) close();
    if (!life.signal.aborted && this.binding.direct) this.watch(life);
    return close;
  }

  private watch(life: AbortController): void {
    this.restartPoll = watchBrowser(life.signal, this.checkCapture, this.close, this.refresh);
    this.refresh();
  }

  private publish(patch: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const notify of this.listeners) notify();
  }

  private readonly close = (): void => {
    this.life?.abort();
    this.uncertainRequest = null;
    this.pending = null;
    this.stopCapture();
    this.publish({ ...initial, closed: true });
  };

  private isCurrent(): boolean {
    const { scope, signal } = this.binding;
    return this.life?.signal.aborted === false && !signal.aborted && !scope.signal.aborted;
  }

  private permits(direction: Direction): boolean {
    return this.isCurrent() && canOperate(this.binding, this.snapshot, direction);
  }

  allows(action: Action, direction: Direction): boolean {
    const { ready, busy, uncertain } = this.snapshot;
    if (!ready || busy || uncertain || !this.permits(direction)) return false;
    if (needsMicrophone(action) && !canUseMicrophone(this.binding.port)) return false;
    if (action === 'mute' && this.binding.port.kind === 'local' && !this.capture) return false;
    return allowsAction(this.binding, this.snapshot, action, direction);
  }

  run(expected: Snapshot, action: Action, direction: Direction): void {
    if (expected !== this.snapshot || !this.allows(action, direction)) return;
    if (action === 'mute' && this.binding.port.kind === 'local') {
      this.publish({ micMuted: !expected.micMuted });
      this.checkCapture();
      return;
    }
    const call = action === 'prepare' ? null : expected.call;
    if (needsMicrophone(action) && call) {
      void this.requestMicrophone(action, call);
      return;
    }
    if (action === 'cancel' || action === 'hangup') this.stopCapture();
    this.beginCommand(action, direction, call);
  }

  cancelMicrophone(expected: Snapshot): void {
    if (this.snapshot === expected && expected.busy === 'mic')
      this.stopCapture('Запрос микрофона отменён.');
  }

  private async requestMicrophone(action: 'start' | 'answer', call: CallRecord): Promise<void> {
    const { port, context } = this.binding;
    const capture: Capture = { call, life: new AbortController() };
    this.capture = capture;
    this.publish({ busy: 'mic', notice: '' });
    this.checkCapture();
    try {
      capture.microphone = await openCallMicrophone({
        port,
        context,
        call,
        signal: capture.life.signal,
        onGranted: () => {
          capture.negotiating = port.kind === 'local';
          this.checkCapture();
        },
        onLost: () => {
          if (this.capture === capture) this.stopCapture('Микрофон или аудиоканал отключён.');
        },
      });
      capture.negotiating = false;
      this.checkCapture();
      if (this.capture === capture) this.beginCommand(action, call.direction, call);
    } catch (error) {
      if (this.capture === capture) this.stopCapture(microphoneFailure(error));
    }
  }

  private stopCapture(notice?: string): void {
    clearTimeout(this.cutoff);
    clearTimeout(this.renewal);
    const capture = this.capture;
    this.capture = null;
    capture?.life.abort();
    const mediaCall = this.pending?.mediaCall;
    if (mediaCall) {
      this.pending?.controller.abort();
      this.pending = null;
      this.uncertainRequest = { call: mediaCall };
      this.publish({ busy: null, uncertain: true });
    }
    if (this.snapshot.busy === 'mic') this.publish({ busy: null });
    this.publish({ micMuted: false, ...(notice && { notice }) });
  }

  private readonly checkCapture = (): void => {
    const capture = this.capture;
    if (!capture) return;
    const { call, busy, ready } = this.snapshot;
    if (
      !ready ||
      !this.permits(capture.call.direction) ||
      !sameLease(call, capture.call) ||
      (busy === 'mic' && call.revision !== capture.call.revision)
    ) {
      this.stopCapture('Доступ к микрофону закрыт.');
      return;
    }
    this.syncCapture(capture, call);
  };

  private syncCapture(capture: Capture, call: CallRecord): void {
    const streaming = call.state === 'connecting' || call.state === 'active';
    if (capture.renewAt !== undefined && !streaming) {
      this.stopCapture('Доступ к микрофону закрыт.');
      return;
    }
    capture.microphone?.update(streaming, call.muted || this.snapshot.micMuted);
    clearTimeout(this.cutoff);
    this.cutoff = setTimeout(this.checkCapture, Date.parse(call.lease_expires_at) - Date.now());
    clearTimeout(this.renewal);
    if (this.snapshot.busy !== 'command' && capture.renewAt !== undefined)
      this.renewal = setTimeout(this.renew, capture.renewAt - Date.now());
  }

  private readonly renew = (): void => {
    this.checkCapture();
    const { call, busy } = this.snapshot;
    if (this.capture && call && !busy) this.beginCommand('renew', call.direction, call);
  };

  readonly refresh = (): void => {
    this.checkCapture();
    // Ticket and upgrade revalidate the session under the same lock as the list query.
    if (!this.isCurrent() || this.pending || this.capture?.negotiating || !this.binding.direct)
      return;
    void this.exchange((signal) => readCalls(this.binding, this.snapshot.call, signal));
  };

  private beginCommand(
    action: Action | 'renew',
    direction: Direction,
    call: CallRecord | null,
  ): void {
    if (!this.permits(direction)) return;
    this.pending?.controller.abort();
    const capture = this.capture;
    const { context, port } = this.binding;
    const mediaAction = needsMicrophone(action) || action === 'renew';
    this.publish({ busy: 'command', notice: '' });
    void this.exchange(
      async (signal) => {
        const result = await sendCallCommand(port, context, { action, direction, call }, signal);
        if (capture && this.capture === capture && mediaAction) {
          if (action === 'renew') await capture.microphone?.renew?.(result, signal);
          signal.throwIfAborted();
          capture.renewAt = nextCallRenewalAt(result, renewMs);
        }
        return afterCommand(this.snapshot, result);
      },
      { call, mediaCall: mediaAction ? (call ?? undefined) : undefined },
    );
  }

  private async exchange(
    request: (signal: AbortSignal) => Promise<CallProjection>,
    command?: { call: CallRecord | null; mediaCall: CallRecord | undefined },
  ): Promise<void> {
    const life = this.life;
    if (!life) return;
    const controller = new AbortController();
    const operation = { controller, mediaCall: command?.mediaCall };
    this.pending = operation;
    const signal = AbortSignal.any([life.signal, controller.signal]);
    const complete = () => {
      if (this.pending !== operation) return false;
      this.pending = null;
      return !signal.aborted && this.isCurrent();
    };
    try {
      const result = await request(signal);
      requireCurrentRevision(result.call, this.snapshot.call);
      if (complete()) this.accept(result, command !== undefined);
    } catch (error) {
      if (complete()) this.failRequest(error, command);
    }
  }

  private accept(result: CallProjection, wasCommand: boolean): void {
    const { call } = result;
    const before = this.uncertainRequest?.call;
    if (call && (call.id !== before?.id || call.revision > before.revision))
      this.uncertainRequest = null;
    this.publish({
      ...result,
      ready: true,
      uncertain: !!this.uncertainRequest || call?.state === 'unknown',
      ...(wasCommand ? { busy: null } : {}),
      ...(!this.snapshot.ready ? { notice: '' } : {}),
    });
    this.checkCapture();
    this.scheduleList(result, wasCommand);
  }

  private scheduleList(result: CallProjection, wasCommand: boolean): void {
    if (wasCommand && !result.views && this.binding.port.kind === 'local') this.restartPoll?.();
  }

  private failRequest(error: unknown, command: { call: CallRecord | null } | undefined): void {
    if (lostCallAccess(error)) {
      this.close();
      return;
    }
    this.stopCapture();
    if (command) this.uncertainRequest = command;
    this.publish({
      ...emptyProjection,
      call: command?.call ?? null,
      ready: false,
      uncertain: !!this.uncertainRequest,
      busy: null,
      notice: command ? 'Ответ на команду не подтверждён.' : 'Состояние звонка не подтверждено.',
    });
  }
}

export function useCallConsole(binding: CallBinding): readonly [Snapshot, CallConsole] {
  const controller = useMemo(() => new CallConsole(binding), [binding]);
  useLayoutEffect(() => controller.mount(), [controller]);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  return [state, controller];
}

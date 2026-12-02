import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { HttpFailure } from '#shared/api';
import {
  canUseMicrophone,
  allowsCallAction,
  needsMicrophone,
  microphoneFailure,
  sameLease,
  sendCallCommand,
  requireCurrentRevision,
  isValidCallContext,
  openCallMicrophone,
  selectCall,
  type Action,
  type CallBinding,
  type CallRecord,
  type Direction,
} from '../api/requests';

export type Snapshot = Readonly<{
  call: CallRecord | null;
  ready: boolean;
  closed: boolean;
  busy: 'mic' | 'command' | null;
  uncertain: boolean;
  notice: string;
}>;
interface Capture {
  life: AbortController;
  call: CallRecord;
  setMuted?: (muted: boolean) => void;
  renewAt?: number;
}
const initial: Snapshot = {
  call: null,
  ready: false,
  closed: false,
  busy: null,
  uncertain: false,
  notice: '',
};
const pollMs = 2000;
const renewMs = 5000;
class CallConsole {
  private snapshot = initial;
  private readonly listeners = new Set<() => void>();
  private life: AbortController | null = null;
  private pending: { controller: AbortController; mediaCall: CallRecord | undefined } | null = null;
  private capture: Capture | null = null;
  private uncertainRequest: { call: CallRecord | null } | null = null;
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
    const close = () => {
      this.close();
    };
    scope.signal.addEventListener('abort', close, { signal: life.signal });
    signal.addEventListener('abort', close, { signal: life.signal });
    if (scope.signal.aborted || signal.aborted || !isValidCallContext(context)) close();
    if (!life.signal.aborted && this.binding.direct) this.watch(life);
    return close;
  }

  private watch(life: AbortController): void {
    const poll = setInterval(this.refresh, pollMs);
    life.signal.addEventListener(
      'abort',
      () => {
        clearInterval(poll);
      },
      { once: true },
    );
    document.addEventListener('visibilitychange', this.checkCapture, { signal: life.signal });
    window.addEventListener('focus', this.checkCapture, { signal: life.signal });
    this.refresh();
  }

  private publish(patch: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const notify of this.listeners) notify();
  }

  private close(): void {
    this.life?.abort();
    this.pending = null;
    this.stopCapture();
    this.publish({ ...initial, closed: true });
  }

  private isCurrent(): boolean {
    return (
      !!this.life &&
      !this.life.signal.aborted &&
      !this.binding.signal.aborted &&
      !this.binding.scope.signal.aborted
    );
  }

  private permits(direction: Direction): boolean {
    return (
      this.isCurrent() &&
      this.binding.direct &&
      this.binding.capabilities[direction] === 'supported' &&
      this.binding.canControl()
    );
  }

  allows(action: Action, direction: Direction): boolean {
    const { ready, busy, call, uncertain } = this.snapshot;
    if (!ready || busy || uncertain || !this.permits(direction)) return false;
    if (needsMicrophone(action) && !canUseMicrophone(this.binding.port)) return false;
    return allowsCallAction(action, direction, call, this.binding.canAcquire);
  }

  run(expected: Snapshot, action: Action, direction: Direction): void {
    if (expected !== this.snapshot || !this.allows(action, direction)) return;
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
      capture.setMuted = await openCallMicrophone({
        port,
        context,
        call,
        signal: capture.life.signal,
        checkCurrent: this.checkCapture,
        onLost: () => {
          if (this.capture === capture) this.stopCapture('Микрофон или аудиоканал отключён.');
        },
      });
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
    if (notice) this.publish({ notice });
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
    capture.setMuted?.(!streaming || call.muted);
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
    if (!this.isCurrent() || this.pending || !this.binding.direct) return;
    const { context, port } = this.binding;
    void this.exchange(async (signal) =>
      selectCall(await port.read(context, signal), context, this.snapshot.call),
    );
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
        if (capture && this.capture === capture && mediaAction)
          capture.renewAt = Date.now() + renewMs;
        return result;
      },
      { call, mediaCall: mediaAction ? (call ?? undefined) : undefined },
    );
  }

  private async exchange(
    request: (signal: AbortSignal) => Promise<CallRecord | null>,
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
      const call = await request(signal);
      requireCurrentRevision(call, this.snapshot.call);
      if (complete()) this.accept(call, command !== undefined);
    } catch (error) {
      if (complete()) this.failRequest(error, command);
    }
  }

  private accept(call: CallRecord | null, wasCommand: boolean): void {
    const before = this.uncertainRequest?.call;
    if (call && (call.id !== before?.id || call.revision > before.revision))
      this.uncertainRequest = null;
    this.publish({
      call,
      ready: true,
      uncertain: !!this.uncertainRequest || call?.state === 'unknown',
      ...(wasCommand ? { busy: null } : {}),
      ...(!this.snapshot.ready ? { notice: '' } : {}),
    });
    this.checkCapture();
  }

  private failRequest(error: unknown, command: { call: CallRecord | null } | undefined): void {
    const failure = error instanceof HttpFailure ? error : undefined;
    if ([401, 403, 404].includes(failure?.status ?? 0) || failure?.code === 'SCOPE_CHANGED') {
      this.close();
      return;
    }
    this.stopCapture();
    if (command) this.uncertainRequest = command;
    this.publish({
      ready: false,
      uncertain: !!this.uncertainRequest,
      busy: null,
      notice: command ? 'Ответ на команду не подтверждён.' : 'Состояние звонка не подтверждено.',
    });
  }
}

export function useCallConsole(binding: CallBinding): {
  state: Snapshot;
  controller: CallConsole;
  canUseMicrophone: boolean;
} {
  const controller = useMemo(() => new CallConsole(binding), [binding]);
  useLayoutEffect(() => controller.mount(), [controller]);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  return { state, controller, canUseMicrophone: canUseMicrophone(binding.port) };
}

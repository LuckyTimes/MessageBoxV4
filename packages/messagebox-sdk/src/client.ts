import {
  MessageBoxDialogLaunchResponse,
  MessageBoxFrameEvent,
  MessageBoxIntegrationOrigin,
} from '@app/contracts';

// This public type stays portable. The wire schema is checked on every received message.
export interface MessageBoxFrameCorrelation {
  readonly schemaVersion: 1;
  readonly instanceId: string;
  readonly generation: number;
  readonly requestNonce: string;
}

type ErrorCode =
  | 'AUTHENTICATION_REQUIRED'
  | 'SESSION_UNAVAILABLE'
  | 'ACCESS_DENIED'
  | 'LAUNCH_UNAVAILABLE'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'INTERNAL_ERROR'
  | 'PROTOCOL_INCOMPATIBLE';

export type MessageBoxLifecycleEvent = Readonly<
  MessageBoxFrameCorrelation &
    (
      | { type: 'ready' | 'expired' | 'revoked' }
      | {
          type: 'error';
          errorCode: ErrorCode;
          correlationId?: string;
        }
    )
>;

export interface MessageBoxOptions {
  readonly container: HTMLElement;
  readonly origin: string;
  readonly timeoutMs?: number;
  readonly onEvent?: (event: MessageBoxLifecycleEvent) => void;
  readonly confirmDialogPeer?: (
    reference: string,
    correlation: MessageBoxFrameCorrelation,
    signal: AbortSignal,
  ) => Promise<boolean>;
}

export type MessageBoxMountResult = Readonly<{
  status:
    | 'ready'
    | 'invalid_bootstrap'
    | 'peer_unavailable'
    | 'unsupported_environment'
    | 'outcome_unknown'
    | 'protocol_incompatible'
    | 'frame_error'
    | 'expired'
    | 'revoked'
    | 'cancelled'
    | 'closed';
}>;

export interface MessageBoxClient {
  mount(bootstrap: unknown): Promise<MessageBoxMountResult>;
  openDialog(load: (signal: AbortSignal) => Promise<unknown>): Promise<MessageBoxMountResult>;
  dispose(): void;
}

interface Operation {
  readonly correlation: MessageBoxFrameCorrelation;
  readonly controller: AbortController;
  readonly settle: (result: MessageBoxMountResult) => void;
  timer: number | undefined;
  frame: HTMLIFrameElement | undefined;
  stopListening: (() => void) | undefined;
  ready: boolean;
}

function exactHttpsOrigin(value: string): boolean {
  return MessageBoxIntegrationOrigin.safeParse(value).success && new URL(value).origin === value;
}

function matchesRequest(
  event: MessageBoxFrameCorrelation,
  expected: MessageBoxFrameCorrelation,
): boolean {
  return (
    event.instanceId === expected.instanceId &&
    event.generation === expected.generation &&
    event.requestNonce === expected.requestNonce
  );
}

function recognizeVersionMismatch(data: unknown, expected: MessageBoxFrameCorrelation): boolean {
  if (typeof data !== 'object' || data === null) return false;
  if ('schemaVersion' in data && data.schemaVersion === 1) return false;
  const versionProbe = MessageBoxFrameEvent.safeParse({ ...data, schemaVersion: 1 });
  return versionProbe.success && matchesRequest(versionProbe.data, expected);
}

type CredentiallessFrame = HTMLIFrameElement & { credentialless: boolean };

function supportsCredentialless(frame: HTMLIFrameElement): frame is CredentiallessFrame {
  return 'credentialless' in frame && frame.credentialless === false;
}

class Client implements MessageBoxClient {
  private active: Operation | undefined;
  private closed = false;
  private generation = 0;
  private readonly instanceId: string;

  constructor(
    private readonly options: MessageBoxOptions,
    private readonly owner: Window,
    private readonly timeout: number,
  ) {
    this.instanceId = owner.crypto.randomUUID();
  }

  mount(bootstrap: unknown): Promise<MessageBoxMountResult> {
    return this.start(() => Promise.resolve(bootstrap));
  }

  openDialog(load: (signal: AbortSignal) => Promise<unknown>): Promise<MessageBoxMountResult> {
    return this.start(load);
  }

  dispose(): void {
    this.closed = true;
    if (this.active) this.finish(this.active, 'cancelled');
  }

  private start(load: (signal: AbortSignal) => Promise<unknown>): Promise<MessageBoxMountResult> {
    if (this.closed) return Promise.resolve({ status: 'closed' });

    const previous = this.active;
    const { promise, resolve } = Promise.withResolvers<MessageBoxMountResult>();
    const operation: Operation = {
      correlation: Object.freeze({
        schemaVersion: 1,
        instanceId: this.instanceId,
        generation: ++this.generation,
        requestNonce: this.owner.crypto.randomUUID(),
      }),
      controller: new AbortController(),
      settle: resolve,
      timer: undefined,
      frame: undefined,
      stopListening: undefined,
      ready: false,
    };
    this.active = operation;
    if (previous) this.finish(previous, 'cancelled');
    if (this.active !== operation) return promise;

    const confirm = this.options.confirmDialogPeer;
    const frame = this.options.container.ownerDocument.createElement('iframe');
    if (!confirm) {
      this.finish(operation, 'peer_unavailable');
    } else if (!supportsCredentialless(frame)) {
      this.finish(operation, 'unsupported_environment');
    } else {
      operation.timer = this.owner.setTimeout(() => {
        this.terminate(operation, 'outcome_unknown');
      }, this.timeout);
      void this.prepare(operation, load, confirm, frame);
    }
    return promise;
  }

  private async prepare(
    operation: Operation,
    load: (signal: AbortSignal) => Promise<unknown>,
    confirm: NonNullable<MessageBoxOptions['confirmDialogPeer']>,
    frame: CredentiallessFrame,
  ): Promise<void> {
    try {
      const signal = operation.controller.signal;
      const raw = await load(signal);
      if (this.active !== operation) return;
      const bootstrap = MessageBoxDialogLaunchResponse.safeParse(raw);
      if (!bootstrap.success || !this.isCurrentBootstrap(bootstrap.data)) {
        this.finish(operation, 'invalid_bootstrap');
        return;
      }
      const { reference, code } = bootstrap.data;
      const allowed: unknown = await confirm(reference, operation.correlation, signal);
      if (this.active !== operation) return;
      if (allowed !== true) {
        this.finish(operation, 'peer_unavailable');
        return;
      }
      if (!this.isCurrentBootstrap(bootstrap.data)) {
        this.finish(operation, 'invalid_bootstrap');
        return;
      }
      frame.credentialless = true;
      this.attach(operation, frame, code);
    } catch {
      if (this.active === operation) this.terminate(operation, 'outcome_unknown');
    }
  }

  private isCurrentBootstrap(bootstrap: {
    parentOrigin: string;
    code: string;
    expiresAt: string;
  }): boolean {
    return (
      bootstrap.parentOrigin === this.owner.location.origin &&
      /^[A-Za-z0-9._-]{1,256}$/u.test(bootstrap.code) &&
      Date.parse(bootstrap.expiresAt) > Date.now()
    );
  }

  private attach(operation: Operation, frame: HTMLIFrameElement, code: string): void {
    frame.title = 'MessageBox';
    frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.setAttribute('allow', 'microphone ' + this.options.origin);
    const listen = (message: MessageEvent<unknown>): void => {
      this.receive(operation, message);
    };
    this.owner.addEventListener('message', listen);
    operation.stopListening = () => {
      this.owner.removeEventListener('message', listen);
    };
    operation.frame = frame;
    this.options.container.append(frame);

    const document = frame.contentDocument;
    if (!document) {
      this.finish(operation, 'unsupported_environment');
      return;
    }
    const url = new URL('/embed/launch', this.options.origin);
    url.searchParams.set('code', code);
    // Start in the blank frame to apply no-referrer without storing the URL in the page.
    const link = document.createElement('a');
    link.href = url.href;
    link.referrerPolicy = 'no-referrer';
    link.rel = 'noreferrer';
    link.click();
  }

  private receive(operation: Operation, message: MessageEvent<unknown>): void {
    if (this.active !== operation || message.origin !== this.options.origin) return;
    const peer = operation.frame?.contentWindow;
    if (!peer || message.source !== peer) return;

    const result = MessageBoxFrameEvent.safeParse(message.data);
    if (!result.success) {
      if (recognizeVersionMismatch(message.data, operation.correlation)) {
        this.terminate(operation, 'protocol_incompatible');
      }
      return;
    }
    if (!matchesRequest(result.data, operation.correlation)) return;
    this.publish(operation, result.data);
  }

  private publish(operation: Operation, event: MessageBoxFrameEvent): void {
    if (event.type === 'ready') {
      if (operation.ready) return;
      operation.ready = true;
      this.clearDeadline(operation);
      operation.settle({ status: 'ready' });
    } else {
      this.terminate(operation, event.type === 'error' ? 'frame_error' : event.type);
    }
    this.options.onEvent?.(Object.freeze(event));
  }

  private terminate(operation: Operation, status: MessageBoxMountResult['status']): void {
    if (this.active !== operation) return;
    this.closed = true;
    this.finish(operation, status);
  }

  private finish(operation: Operation, status: MessageBoxMountResult['status']): void {
    if (this.active === operation) this.active = undefined;
    this.clearDeadline(operation);
    operation.stopListening?.();
    operation.stopListening = undefined;
    operation.frame?.remove();
    operation.frame = undefined;
    operation.settle({ status });
    operation.controller.abort();
  }

  private clearDeadline(operation: Operation): void {
    if (operation.timer === undefined) return;
    this.owner.clearTimeout(operation.timer);
    operation.timer = undefined;
  }
}

export function createMessageBox(options: MessageBoxOptions): MessageBoxClient {
  const owner = options.container.ownerDocument.defaultView;
  const timeout = options.timeoutMs ?? 10_000;
  if (!owner || !owner.isSecureContext || !exactHttpsOrigin(owner.location.origin)) {
    throw new TypeError('A secure HTTPS parent is required');
  }
  if (!exactHttpsOrigin(options.origin) || options.origin === owner.location.origin) {
    throw new TypeError('A distinct exact HTTPS MessageBox origin is required');
  }
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 2_147_483_647) {
    throw new TypeError('A valid mount timeout is required');
  }
  return new Client({ ...options }, owner, timeout);
}

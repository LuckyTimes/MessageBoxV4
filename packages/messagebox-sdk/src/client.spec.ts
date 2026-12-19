import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMessageBox } from './index.js';
import type { MessageBoxFrameCorrelation, MessageBoxLifecycleEvent } from './index.js';

const origin = 'https://messagebox.test';
const reference = '00000000-1111-4111-8111-222222222222';
const bootstrap = {
  reference,
  code: 'synthetic-dialog-code',
  expiresAt: '2099-01-01T00:00:00Z',
  purpose: 'dialog',
  parentOrigin: 'https://parent.test',
};

function fixture(timeoutMs = 1_000) {
  const container = document.createElement('div');
  document.body.append(container);
  const events = vi.fn<(event: MessageBoxLifecycleEvent) => void>();
  const correlation: MessageBoxFrameCorrelation[] = [];
  const confirm = vi.fn(async (_reference: string, expected: MessageBoxFrameCorrelation) => {
    await Promise.resolve();
    correlation.push(expected);
    return true;
  });
  const client = createMessageBox({
    container,
    origin,
    timeoutMs,
    onEvent: events,
    confirmDialogPeer: confirm,
  });
  const send = (
    data: Record<string, unknown> = { type: 'ready' },
    eventOrigin = origin,
    source = container.querySelector('iframe')?.contentWindow,
  ) => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { ...correlation.at(-1), ...data },
        origin: eventOrigin,
        source,
      }),
    );
  };
  return { container, client, events, correlation, confirm, send };
}

async function flush(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe('browser SDK public lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(HTMLIFrameElement.prototype, 'credentialless', {
      configurable: true,
      value: false,
      writable: true,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLIFrameElement.prototype, 'credentialless');
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('rejects parent origin as peer and rejects noncanonical origins', () => {
    const container = document.createElement('div');
    for (const invalid of [
      'http://messagebox.test',
      'https://parent.test',
      'https://MESSAGEBOX.test',
      'https://messagebox.test/',
      'https://messagebox.test:443',
      'https://messagebox.test?x=1',
      'https://user@messagebox.test',
      'https://messagebox.test#x',
    ]) {
      expect(() => createMessageBox({ container, origin: invalid })).toThrow(TypeError);
    }
  });

  it.each([
    null,
    { ...bootstrap, purpose: 'cabinet' },
    { ...bootstrap, tenant: reference },
    { ...bootstrap, parentOrigin: 'https://foreign.test' },
    { ...bootstrap, expiresAt: '2020-01-01T00:00:00Z' },
    { ...bootstrap, code: 'x&role=admin' },
    { ...bootstrap, code: '' },
    { ...bootstrap, reference: 'other' },
  ])('denies the bootstrap before setup or navigation (%#)', async (input) => {
    const { client, container, confirm } = fixture();
    await expect(client.mount(input)).resolves.toEqual({ status: 'invalid_bootstrap' });
    expect(confirm).not.toHaveBeenCalled();
    expect(container.children).toHaveLength(0);
  });

  it('closes without requesting a launch when correlation setup is absent', async () => {
    const container = document.createElement('div');
    const client = createMessageBox({ container, origin });
    const load = vi.fn();
    await expect(client.openDialog(load)).resolves.toEqual({ status: 'peer_unavailable' });
    expect(load).not.toHaveBeenCalled();
    expect(container.children).toHaveLength(0);
  });

  it('closes before any launch in a browser without credentialless isolation', async () => {
    Reflect.deleteProperty(HTMLIFrameElement.prototype, 'credentialless');
    const { client, container, confirm } = fixture();
    const load = vi.fn();
    await expect(client.openDialog(load)).resolves.toEqual({ status: 'unsupported_environment' });
    expect(load).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(container.children).toHaveLength(0);
  });

  it('denies renderer setup that is not positively confirmed', async () => {
    const { client, container, confirm } = fixture();
    confirm.mockResolvedValueOnce(false);
    await expect(client.mount(bootstrap)).resolves.toEqual({ status: 'peer_unavailable' });
    expect(container.children).toHaveLength(0);
  });

  it('rechecks bootstrap expiry after setup returns', async () => {
    const { client, container, confirm } = fixture();
    const setup = Promise.withResolvers<boolean>();
    confirm.mockReturnValueOnce(setup.promise);
    const expiresAt = new Date(Date.now() + 25).toISOString();
    const result = client.mount({ ...bootstrap, expiresAt });
    await vi.advanceTimersByTimeAsync(26);
    setup.resolve(true);
    await expect(result).resolves.toEqual({ status: 'invalid_bootstrap' });
    expect(container.children).toHaveLength(0);
  });

  it('accepts exact lifecycle metadata, ignores duplicates and removes only its frame on revoke', async () => {
    const { client, container, events, correlation, send } = fixture();
    const sibling = document.createElement('span');
    container.append(sibling);
    const pending = client.mount(bootstrap);
    await flush();
    send();
    send();
    await expect(pending).resolves.toEqual({ status: 'ready' });
    await vi.advanceTimersByTimeAsync(1_001);
    expect(container.querySelectorAll('iframe')).toHaveLength(1);
    expect(container.querySelector('iframe')?.getAttribute('allow')).toBe(
      'microphone https://messagebox.test',
    );
    send({ type: 'revoked' });
    send();
    expect([...container.children]).toEqual([sibling]);
    expect(events.mock.calls).toEqual([
      [{ ...correlation[0], type: 'ready' }],
      [{ ...correlation[0], type: 'revoked' }],
    ]);
    expect(Object.isFrozen(events.mock.calls[0]?.[0])).toBe(true);
    await expect(client.mount(bootstrap)).resolves.toEqual({ status: 'closed' });
  });

  it('ignores incorrect origin, source, scope correlation, type and unreviewed metadata', async () => {
    const { client, container, events, send } = fixture();
    const pending = client.mount(bootstrap);
    await flush();
    send({}, 'null');
    send({}, 'https://messagebox.test.evil.test');
    send({}, origin, window);
    send({ type: 'ready', generation: 99 });
    send({ type: 'ready', instanceId: reference });
    send({ type: 'ready', requestNonce: 'wrong' });
    send({ type: 'ready', schemaVersion: '1', requestNonce: 'wrong' });
    send({ type: 'renewal_requested', renewalSelector: 'synthetic' });
    send({ type: 'ready', tenant: reference });
    send({ type: 'error', errorCode: 'ACCESS_DENIED', bearer: 'synthetic' });
    expect(events).not.toHaveBeenCalled();
    expect(container.children).toHaveLength(1);
    send();
    await expect(pending).resolves.toEqual({ status: 'ready' });
    client.dispose();
  });

  it.each([2, undefined])(
    'fails closed for a correlated peer without schema v1 (%s)',
    async (schemaVersion) => {
      const { client, container, events, send } = fixture();
      const pending = client.mount(bootstrap);
      await flush();
      send({ type: 'ready', schemaVersion });
      await expect(pending).resolves.toEqual({ status: 'protocol_incompatible' });
      expect(container.children).toHaveLength(0);
      expect(events).not.toHaveBeenCalled();
    },
  );

  it.each(['expired', 'revoked'] as const)('closes protected DOM on pre-ready %s', async (type) => {
    const { client, container, events, send } = fixture();
    const pending = client.mount(bootstrap);
    await flush();
    send({ type });
    await expect(pending).resolves.toEqual({ status: type });
    expect(container.children).toHaveLength(0);
    expect(events).toHaveBeenCalledTimes(1);
  });

  it('publishes the reviewed error code and UUID only', async () => {
    const { client, container, events, correlation, send } = fixture();
    const pending = client.mount(bootstrap);
    await flush();
    send({ type: 'error', errorCode: 'ACCESS_DENIED', correlationId: 'raw response' });
    send({ type: 'error', errorCode: 'UNREVIEWED', correlationId: reference });
    expect(events).not.toHaveBeenCalled();
    send({ type: 'error', errorCode: 'ACCESS_DENIED', correlationId: reference });
    await expect(pending).resolves.toEqual({ status: 'frame_error' });
    expect(container.children).toHaveLength(0);
    expect(events.mock.calls).toEqual([
      [{ ...correlation[0], type: 'error', errorCode: 'ACCESS_DENIED', correlationId: reference }],
    ]);
  });

  it('replaces the latest operation and discards delayed launch result and old peer', async () => {
    const { client, container, events, correlation, confirm, send } = fixture();
    const first = client.mount(bootstrap);
    await flush();
    const oldPeer = container.querySelector('iframe')?.contentWindow;
    const oldContext = correlation[0];
    const delayed = Promise.withResolvers<unknown>();
    let signal: AbortSignal | undefined;
    const second = client.openDialog((abort) => {
      signal = abort;
      return delayed.promise;
    });
    expect(container.children).toHaveLength(0);
    const third = client.mount({ ...bootstrap, code: 'fresh' });
    await flush();
    delayed.resolve(bootstrap);
    await flush();
    send({ ...oldContext, type: 'ready' }, origin, oldPeer);
    expect(events).not.toHaveBeenCalled();
    send();
    await expect(Promise.all([first, second, third])).resolves.toEqual([
      { status: 'cancelled' },
      { status: 'cancelled' },
      { status: 'ready' },
    ]);
    expect(signal?.aborted).toBe(true);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(correlation[0]?.requestNonce).not.toBe(correlation[1]?.requestNonce);
    expect(correlation[1]?.generation).toBe(3);
    client.dispose();
  });

  it('disposes during delayed setup and leaves no active deadline or DOM', async () => {
    const { client, container, confirm, events } = fixture();
    const setup = Promise.withResolvers<boolean>();
    confirm.mockReturnValueOnce(setup.promise);
    const pending = client.mount(bootstrap);
    await flush();
    client.dispose();
    client.dispose();
    setup.resolve(true);
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(pending).resolves.toEqual({ status: 'cancelled' });
    await expect(client.mount(bootstrap)).resolves.toEqual({ status: 'closed' });
    expect(container.children).toHaveLength(0);
    expect(events).not.toHaveBeenCalled();
  });

  it('times out an unanswered frame once and drops late ready', async () => {
    const { client, container, confirm, events, send } = fixture(30);
    const pending = client.mount(bootstrap);
    await flush();
    const peer = container.querySelector('iframe')?.contentWindow;
    await vi.advanceTimersByTimeAsync(100);
    send({ type: 'ready' }, origin, peer);
    await expect(pending).resolves.toEqual({ status: 'outcome_unknown' });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(container.children).toHaveLength(0);
    expect(events).not.toHaveBeenCalled();
  });

  it('does not replay a load after a timeout or rejected response', async () => {
    const delayed = Promise.withResolvers<unknown>();
    const current = fixture(30);
    const load = vi.fn(() => delayed.promise);
    const pending = current.client.openDialog(load);
    await vi.advanceTimersByTimeAsync(100);
    delayed.resolve(bootstrap);
    await flush();
    await expect(pending).resolves.toEqual({ status: 'outcome_unknown' });
    expect(load).toHaveBeenCalledTimes(1);
    expect(current.confirm).not.toHaveBeenCalled();
    const rejected = fixture();
    const failing = vi.fn(() => Promise.reject(new Error('synthetic private payload')));
    await expect(rejected.client.openDialog(failing)).resolves.toEqual({
      status: 'outcome_unknown',
    });
    expect(failing).toHaveBeenCalledTimes(1);
    expect(rejected.events).not.toHaveBeenCalled();
  });
});

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HttpFailure } from '#shared/api';
import {
  createLocalCallPort,
  type CallBinding,
  type CallPort,
  type CallRecord,
} from '../api/requests';
import { View } from './View';

const clock = Date.UTC(2026, 10, 28, 12);
const id = (end: number) => '00000000-0000-4000-8000-' + String(end).padStart(12, '0');
let root: Root;
let host: HTMLDivElement;
const getUserMedia = vi.fn<() => Promise<{ getTracks: () => EventTarget[] }>>();

function fixture(patch: Partial<CallBinding> = {}) {
  const scope = new AbortController();
  const authority = new AbortController();
  const media = new AbortController();
  const context = {
    subject_id: id(1),
    conversation_id: id(2),
    account_id: id(3),
    session_id: id(4),
    client_instance_id: id(5),
    expected_assignment_version: 2,
    dialog_generation: 7,
    ...patch.context,
  };
  const initial: CallRecord = {
    id: id(6),
    account_id: context.account_id,
    subject_id: context.subject_id,
    conversation_id: context.conversation_id,
    direction: 'outgoing',
    state: 'prepared',
    provider: 'max',
    revision: 1,
    lease_generation: 1,
    lease_expires_at: new Date(clock + 15000).toISOString(),
    muted: false,
    controls_available: true,
    recovery: 'explicit_resume',
  };
  const close = vi.fn();
  const openMedia = vi.fn<NonNullable<Extract<CallPort, { kind: 'synthetic' }>['openMedia']>>(() =>
    Promise.resolve({ lost: media.signal, close }),
  );
  const state: { record: CallRecord | null } = { record: initial };
  const read = vi.fn<CallPort['read']>(() =>
    Promise.resolve({
      accounts: [{ account_id: context.account_id, calls: state.record ? [state.record] : [] }],
    }),
  );
  const command = vi.fn<CallPort['command']>(() => Promise.resolve(initial));
  const port = { kind: 'synthetic' as const, read, command, openMedia };
  const binding: CallBinding = {
    context,
    scope: { identity: 'synthetic', signal: scope.signal },
    signal: authority.signal,
    direct: true,
    canAcquire: true,
    canControl: () => true,
    capabilities: { incoming: 'supported', outgoing: 'supported' },
    port,
    ...patch,
  };
  return { binding, scope, authority, initial, state, read, command, openMedia, close, media };
}

function grant() {
  const track = Object.assign(new EventTarget(), {
    kind: 'audio',
    enabled: true,
    readyState: 'live',
    stop: vi.fn(),
  });
  const pending = Promise.withResolvers<{ getTracks: () => EventTarget[] }>();
  getUserMedia.mockReturnValue(pending.promise);
  return {
    track,
    resolve: () => {
      pending.resolve({ getTracks: () => [track] });
    },
  };
}

function settle(action: () => unknown) {
  return act(async () => {
    await action();
  });
}

function button(label: string) {
  return Array.from(host.querySelectorAll('button')).find((value) => value.textContent === label);
}

async function click(label: string) {
  const control = button(label);
  expect(control?.disabled).toBe(false);
  await settle(() => {
    control?.click();
  });
}

async function render(binding: CallBinding | null) {
  await settle(() => {
    root.render(binding ? <View binding={binding} /> : null);
  });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.useFakeTimers();
  vi.setSystemTime(clock);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  getUserMedia.mockReset();
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('reads and prepares a selected MAX account, then recovers preparation without acquiring audio', async () => {
  const f = fixture();
  f.state.record = null;
  await render(f.binding);
  await click('Обновить состояние');
  await click('Подготовить звонок');
  await click('Восстановить подготовку');

  expect(f.read).toHaveBeenCalledWith(f.binding.context, expect.any(AbortSignal));
  expect(f.command.mock.calls.map(([request]) => request.action)).toEqual(['prepare', 'resume']);
  expect(f.command.mock.calls[0]?.[0]).toMatchObject(f.binding.context);
  expect(getUserMedia).not.toHaveBeenCalled();
  expect(f.openMedia).not.toHaveBeenCalled();
});

it.each([
  ['NotAllowedError', 'Доступ к микрофону отклонён.'],
  ['NotFoundError', 'Микрофон не найден.'],
])('keeps the prepared server call when the browser reports %s', async (error, message) => {
  const f = fixture();
  getUserMedia.mockRejectedValue(new DOMException(error, error));

  await render(f.binding);
  await click('Позвонить');

  expect(host.textContent).toContain(message);
  expect(host.textContent).toContain('Звонок подготовлен');
  expect(f.openMedia).not.toHaveBeenCalled();
  expect(f.command).not.toHaveBeenCalled();
});

it.each(['cancel', 'unmount', 'revoke', 'scope switch'])(
  'stops a late permission grant after %s',
  async (reason) => {
    const f = fixture();
    const { track, resolve } = grant();
    const second = fixture({
      context: { ...f.binding.context, account_id: id(9), session_id: id(8) },
    });
    await render(f.binding);
    await click('Позвонить');
    if (reason === 'cancel') await click('Отменить запрос микрофона');
    if (reason === 'unmount') await render(null);
    if (reason === 'revoke')
      await settle(() => {
        f.authority.abort();
      });
    if (reason === 'scope switch') await render(second.binding);

    await settle(resolve);

    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(f.openMedia).not.toHaveBeenCalled();
    expect(f.command).not.toHaveBeenCalled();
  },
);

it.each([5000, 2500])('renews at %d ms and releases on ownership loss', async (renewalDelay) => {
  const f = fixture();
  const { track, resolve } = grant();
  const expiresAt = new Date(clock + renewalDelay + 5000).toISOString();
  const active: CallRecord = {
    ...f.initial,
    state: 'active',
    revision: 2,
    lease_expires_at: expiresAt,
  };
  const renewed: CallRecord = {
    ...active,
    revision: 3,
    lease_expires_at: new Date(clock + 20000).toISOString(),
  };
  f.command.mockImplementation(({ action }) => {
    f.state.record = action === 'renew' ? renewed : active;
    return Promise.resolve(f.state.record);
  });
  await render(f.binding);
  const call = button('Позвонить');
  await settle(() => {
    call?.click();
    call?.click();
  });
  await settle(resolve);
  await settle(() => vi.advanceTimersByTimeAsync(renewalDelay - 1));
  expect(f.command).toHaveBeenCalledTimes(1);
  expect(track.enabled).toBe(true);
  await settle(() => vi.advanceTimersByTimeAsync(1));
  expect(f.command.mock.calls.map(([request]) => request.action)).toEqual(['start', 'renew']);

  f.state.record = { ...renewed, controls_available: false, lease_generation: 2, revision: 4 };
  await settle(() => vi.advanceTimersByTimeAsync(1000));
  await settle(() => vi.advanceTimersByTimeAsync(5000));

  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(track.stop).toHaveBeenCalledTimes(1);
  expect(f.close).toHaveBeenCalledTimes(1);
  expect(f.command).toHaveBeenCalledTimes(2);
  expect(button('Завершить звонок')?.disabled).toBe(true);
});

it('stops a live microphone on lease expiry even when renewal is pending', async () => {
  const f = fixture();
  const { track, resolve } = grant();
  const active: CallRecord = { ...f.initial, state: 'active', revision: 2 };
  const deferred = Promise.withResolvers<CallRecord>();
  f.command.mockImplementation(({ action }) => {
    if (action === 'renew') return deferred.promise;
    f.state.record = active;
    return Promise.resolve(active);
  });
  await render(f.binding);
  await click('Позвонить');
  await settle(resolve);
  await settle(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(f.command.mock.calls[1]?.[1].aborted).toBe(true);

  await settle(() => {
    deferred.resolve({
      ...active,
      revision: 3,
      lease_expires_at: new Date(clock + 30000).toISOString(),
    });
  });

  expect(track.stop).toHaveBeenCalledTimes(1);
  expect(f.close).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('Исход не подтверждён');
  expect(button('Завершить звонок')?.disabled).toBe(true);
});

it('leaves an uncertain submitted start fenced until a newer server projection', async () => {
  const f = fixture();
  const { track, resolve } = grant();
  f.command.mockRejectedValue(new HttpFailure('network'));
  await render(f.binding);
  await click('Позвонить');
  await settle(resolve);
  await click('Обновить состояние');
  expect(button('Позвонить')?.disabled).toBe(true);
  expect(host.textContent).toContain('Исход не подтверждён');

  f.state.record = { ...f.initial, state: 'active', revision: 2 };
  await click('Обновить состояние');

  expect(host.textContent).toContain('Звонок активен');
  expect(host.textContent).not.toContain('Исход не подтверждён');
  expect(track.stop).toHaveBeenCalledTimes(1);
  expect(f.command).toHaveBeenCalledTimes(1);
  expect(getUserMedia).toHaveBeenCalledTimes(1);
});

it('keeps the microphone action disabled outside the secure browser context', async () => {
  vi.stubGlobal('isSecureContext', false);
  await render(fixture().binding);
  expect(button('Позвонить')?.disabled).toBe(true);
  expect(getUserMedia).not.toHaveBeenCalled();
});

it('uses only CSRF-protected same-origin local control endpoints and parses the scope', async () => {
  const f = fixture();
  const { scope, context } = f.binding;
  const { provider, direction, state, id: callId } = f.initial;
  const views = [{ provider, direction, state, id: callId, mine: true, can_claim: true }];
  const accounts = [{ account_id: context.account_id, calls: [f.initial], call_views: views }];
  const fetchMock = vi.fn(() => Promise.resolve(Response.json({ accounts })));
  vi.stubGlobal('fetch', fetchMock);

  await render({ ...f.binding, port: createLocalCallPort(scope, 'synthetic-csrf') });

  expect(button('Позвонить')?.disabled).toBe(true);
  expect(host.querySelector('li')?.textContent).toContain('MAX');
  expect(button('Отменить подготовку')?.disabled).toBe(true);
  expect(fetchMock).toHaveBeenCalledWith(
    new URL('/api/v1/calls/control/query', location.origin),
    expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      headers: new Headers({
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CSRF-Token': 'synthetic-csrf',
      }),
      body: JSON.stringify({
        contexts: [
          { ...context, include_directional_availability: true, include_call_views: true },
        ],
      }),
    }),
  );
  expect(getUserMedia).not.toHaveBeenCalled();
});

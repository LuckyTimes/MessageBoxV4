import { afterEach, expect, it, vi } from 'vitest';
import { openCabinetSocket, type SocketGrant } from './requests';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function openSocket(dispatchOpen = true) {
  vi.useFakeTimers();
  const socket = Object.assign(new EventTarget(), { close: vi.fn(), send: vi.fn() });
  vi.stubGlobal(
    'WebSocket',
    vi.fn(function () {
      return socket;
    }),
  );
  const controller = new AbortController();
  const events = { onConnected: vi.fn(), onHint: vi.fn(), onEnd: vi.fn() };
  const grant: SocketGrant = {
    broker: { ticket: 't'.repeat(43), expires_at: Date.now() + 60_000 },
    subscription_proof: 'p'.repeat(43),
    channel: 'c'.repeat(43),
    access_revision: 'r'.repeat(43),
    recovery: 'resync',
  };

  openCabinetSocket(grant, controller.signal, events);
  if (dispatchOpen) socket.dispatchEvent(new Event('open'));
  return { socket, controller, events, grant };
}

it('does not send an expired ticket if the socket opens after the clock advances', () => {
  const { socket, controller, events, grant } = openSocket(false);
  vi.setSystemTime(grant.broker.expires_at);

  socket.dispatchEvent(new Event('open'));
  controller.abort();

  expect(socket.send).not.toHaveBeenCalled();
  expect(events.onEnd).toHaveBeenCalledExactlyOnceWith('expired');
});

it('rejects a late subscription reply even if the timeout callback is delayed', () => {
  const { socket, controller, events, grant } = openSocket();
  const connect = { client: 'test', subs: { [grant.channel]: {} } };
  const data = JSON.stringify({ id: 1, connect });
  const clock = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 10_000);

  socket.dispatchEvent(new MessageEvent('message', { data }));
  clock.mockRestore();
  controller.abort();

  expect(events.onConnected).not.toHaveBeenCalled();
  expect(events.onEnd).toHaveBeenCalledExactlyOnceWith('lost');
});

it('does not extend the subscription deadline for unsolicited pings or malformed frames', () => {
  const { socket, controller, events } = openSocket();

  vi.advanceTimersByTime(9000);
  socket.dispatchEvent(new MessageEvent('message', { data: '{}' }));
  socket.dispatchEvent(new MessageEvent('message', { data: 'invalid' }));
  vi.advanceTimersByTime(1000);
  controller.abort();

  expect(events.onConnected).not.toHaveBeenCalled();
  expect(events.onEnd).toHaveBeenCalledExactlyOnceWith('lost');
});

it('does not extend an admitted ticket when a ping follows a clock rollback', () => {
  const { socket, controller, events, grant } = openSocket();
  const connect = { client: 'test', subs: { [grant.channel]: {} }, ping: 60, pong: true };
  const data = JSON.stringify({ id: 1, connect });
  socket.dispatchEvent(new MessageEvent('message', { data }));

  vi.advanceTimersByTime(5000);
  vi.setSystemTime(Date.now() - 60_000);
  socket.dispatchEvent(new MessageEvent('message', { data: '{}' }));
  vi.advanceTimersByTime(55_000);
  controller.abort();

  expect(events.onConnected).toHaveBeenCalledOnce();
  expect(socket.send).toHaveBeenLastCalledWith('{}');
  expect(events.onEnd).toHaveBeenCalledExactlyOnceWith('expired');
});

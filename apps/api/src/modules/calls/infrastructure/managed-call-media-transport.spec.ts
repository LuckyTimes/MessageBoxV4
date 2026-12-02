import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CallUnavailableError } from '../domain/call-control.js';
import type { CallMediaTransportLease } from '../domain/call-media.js';
import { ManagedCallMediaTransport } from './managed-call-media-transport.js';

describe('Managed Calls media transport', () => {
  const target = {
    tenantId: 'tenant-a',
    accountId: 'account-a',
    subjectId: 'subject-a',
    conversationId: 'dialog-a',
    callId: 'call-a',
    transportEpoch: 'epoch-a',
  };
  const lease: CallMediaTransportLease = {
    target,
    leaseId: 'lease-a',
    provider: 'whatsapp',
    direction: 'outgoing',
    expiresAt: 15_000,
  };

  function connectFixture(acknowledged = true) {
    let wall = 0;
    const provider = new AbortController();
    const closed = vi.fn();
    const connect = vi.fn<ConstructorParameters<typeof ManagedCallMediaTransport>[1]>(
      (_lease, { signal, acknowledge }) => {
        signal.addEventListener('abort', closed, { once: true });
        if (acknowledged) acknowledge();
        return provider.signal;
      },
    );
    const transport = new ManagedCallMediaTransport({ now: () => wall }, connect);
    return { provider, closed, connect, transport, setTime: (now: number) => (wall = now) };
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('closes only the exact lease and rejects renewal after closure', () => {
    const { transport, closed } = connectFixture();
    transport.open(lease);

    transport.close({ ...lease, target: { ...target, transportEpoch: 'epoch-b' } });
    transport.close({ ...lease, leaseId: 'lease-b' });
    transport.close({ ...lease, provider: 'max' });
    expect(closed).not.toHaveBeenCalled();

    transport.close(lease);
    transport.close(lease);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(() => {
      transport.renew(lease);
    }).toThrow(CallUnavailableError);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('enforces hard expiry even without further provider traffic', () => {
    const { transport, closed, connect } = connectFixture();
    transport.open(lease);
    const lifetime = connect.mock.calls[0]?.[1];

    vi.advanceTimersByTime(14_999);
    expect(lifetime?.allowsTraffic()).toBe(true);
    vi.advanceTimersByTime(1);

    expect(lifetime?.allowsTraffic()).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(() => {
      transport.renew(lease);
    }).toThrow(CallUnavailableError);
  });

  it('honors a fresh renewal and cuts off traffic at the new deadline before timer dispatch', () => {
    const { transport, connect, closed, setTime } = connectFixture();
    transport.open(lease);
    const lifetime = connect.mock.calls[0]?.[1];
    setTime(5_000);
    vi.advanceTimersByTime(5_000);
    transport.renew({ ...lease, expiresAt: 20_000 });

    setTime(15_000);
    vi.advanceTimersByTime(10_000);
    expect(lifetime?.allowsTraffic()).toBe(true);

    setTime(20_000);
    expect(lifetime?.allowsTraffic()).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cuts off both local directions when the provider signals a terminal outcome', () => {
    const { transport, connect, closed, provider } = connectFixture();
    transport.open(lease);
    const lifetime = connect.mock.calls[0]?.[1];

    provider.abort(new Error('synthetic provider failure'));

    expect(lifetime?.signal.aborted).toBe(true);
    expect(lifetime?.signal.reason).toBeInstanceOf(DOMException);
    expect(lifetime?.allowsTraffic()).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(() => {
      transport.renew(lease);
    }).toThrow(CallUnavailableError);
  });

  it('aborts partial provider initiation and exposes only the stable failure', () => {
    const { closed, connect, transport } = connectFixture();
    connect.mockImplementationOnce((_lease, { signal }) => {
      signal.addEventListener('abort', closed, { once: true });
      throw new Error('synthetic provider failure');
    });

    expect(() => {
      transport.open(lease);
    }).toThrow(CallUnavailableError);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(connect.mock.calls[0]?.[1].allowsTraffic()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('requires provider acknowledgement and keeps one live leg across epoch changes', () => {
    const { transport, connect } = connectFixture(false);
    transport.open(lease);
    const lifetime = connect.mock.calls[0]?.[1];
    const other = { ...lease, target: { ...target, transportEpoch: 'epoch-b' } };

    expect(transport.readyLease(target)).toBeNull();
    expect(lifetime?.allowsTraffic()).toBe(false);
    expect(() => {
      transport.renew(lease);
    }).toThrow(CallUnavailableError);
    expect(() => {
      transport.open(other);
    }).toThrow(CallUnavailableError);

    lifetime?.acknowledge();
    expect(transport.readyLease(target)).toEqual(lease);
    expect(lifetime?.allowsTraffic()).toBe(true);
    transport.close(lease);
    transport.open(other);
    lifetime?.acknowledge();
    expect(transport.readyLease(target)).toBeNull();
    transport.close(other);
  });

  it('rejects expired and oversized deadlines before connecting to the provider', () => {
    const { transport, connect } = connectFixture();

    expect(() => {
      transport.open({ ...lease, expiresAt: 0 });
    }).toThrow(CallUnavailableError);
    expect(() => {
      transport.open({ ...lease, expiresAt: 15_001 });
    }).toThrow(CallUnavailableError);

    expect(connect).not.toHaveBeenCalled();
  });
});

import { act, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HttpFailure } from '#shared/api';
import { FreshnessView, useFreshness } from '../index';
import type { FreshnessConfirmation, FreshnessModel, FreshnessOptions } from '../index';

const clock = Date.UTC(2026, 10, 28, 12);
let host: HTMLDivElement;
let root: Root;
let model: FreshnessModel<string>;
const mutation = vi.fn<(kind: string) => void>();

function authoritativeFixture(identity = 'synthetic-A', expiresAt = clock + 90_000) {
  const owner = new AbortController();
  const context = { scope: { identity, signal: owner.signal }, contextKey: 'route-1', expiresAt };
  const reads: {
    signal: AbortSignal;
    result: PromiseWithResolvers<FreshnessConfirmation<string>>;
  }[] = [];
  const read = vi.fn<FreshnessOptions<string>['read']>((_context, signal) => {
    const result = Promise.withResolvers<FreshnessConfirmation<string>>();
    reads.push({ signal, result });
    return result.promise;
  });
  return { context, owner, read, reads, onCleanup: vi.fn() };
}

type Fixture = ReturnType<typeof authoritativeFixture>;

function Harness(options: FreshnessOptions<string>) {
  const current = useFreshness(options);
  useLayoutEffect(() => {
    model = current;
  }, [current]);
  return (
    <FreshnessView model={current}>
      {(snapshot) => (
        <button
          id="protected"
          type="button"
          onClick={() => {
            if (snapshot.canMutate()) mutation('send');
          }}
        >
          {snapshot.data}
        </button>
      )}
    </FreshnessView>
  );
}

function render(fixture: Fixture, contextKey = fixture.context.contextKey) {
  const { context, read, onCleanup } = fixture;
  act(() => {
    root.render(<Harness {...context} contextKey={contextKey} read={read} onCleanup={onCleanup} />);
  });
}

function settle(action: () => void) {
  return act(async () => {
    action();
    await Promise.resolve();
  });
}

async function confirm(fixture: Fixture, index: number, data: string, authority = fixture.context) {
  await settle(() => fixture.reads.at(index)?.result.resolve({ ...authority, data }));
}

async function fail(fixture: Fixture, index: number, error: HttpFailure) {
  await settle(() => fixture.reads.at(index)?.result.reject(error));
}

async function tick(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

function protectedContent() {
  return host.querySelector<HTMLButtonElement>('#protected');
}

function manualRefresh() {
  act(() => host.querySelector<HTMLButtonElement>('section > button')?.click());
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'performance'] });
  vi.setSystemTime(clock);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  mutation.mockClear();
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('opens only a confirmed projection and gives each confirmation its own live mutation guard', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  expect(protectedContent()).toBeNull();
  expect(fixture.read).toHaveBeenCalledWith(fixture.context, fixture.reads[0]?.signal);

  await confirm(fixture, 0, 'synthetic first snapshot');
  const previous = model.snapshot;
  expect(previous?.canMutate()).toBe(true);

  manualRefresh();
  manualRefresh();
  expect(fixture.read).toHaveBeenCalledTimes(2);
  expect(previous?.canMutate()).toBe(false);

  await confirm(fixture, 1, 'synthetic refreshed snapshot');
  expect(previous?.canMutate()).toBe(false);
  expect(model.snapshot?.canMutate()).toBe(true);
  expect(protectedContent()?.textContent).toBe('synthetic refreshed snapshot');
  expect(fixture.onCleanup).not.toHaveBeenCalled();
});

it('coalesces pending hints and publishes only the post-hint snapshot', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  await confirm(fixture, 0, 'confirmed before hints');
  act(() => {
    model.invalidate();
    model.invalidate();
    model.invalidate();
    model.refresh();
  });
  expect(fixture.read).toHaveBeenCalledTimes(2);

  await confirm(fixture, 1, 'superseded by hints');
  expect(fixture.read).toHaveBeenCalledTimes(3);
  expect(protectedContent()?.textContent).toBe('confirmed before hints');
  expect(model.snapshot?.canMutate()).toBe(false);

  await confirm(fixture, 2, 'confirmed after hints');
  expect(protectedContent()?.textContent).toBe('confirmed after hints');
  expect(model.snapshot?.canMutate()).toBe(true);
});

it('preserves the watchdog during a failed refresh and fences a read pending at 20 seconds', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  await confirm(fixture, 0, 'confirmed');
  const snapshot = model.snapshot;

  await tick(12_000);
  manualRefresh();
  await fail(fixture, 1, new HttpFailure('http', 503));
  expect(host.textContent).toContain('Не удалось обновить');
  expect(snapshot?.canMutate()).toBe(false);
  await tick(7_999);
  manualRefresh();
  expect(protectedContent()).not.toBeNull();

  await tick(1);
  expect(fixture.reads[2]?.signal.aborted).toBe(true);
  expect(snapshot?.signal.aborted).toBe(true);
  expect(fixture.onCleanup).toHaveBeenCalledExactlyOnceWith('watchdog');
  expect(protectedContent()).toBeNull();

  manualRefresh();
  await confirm(fixture, 2, 'obsolete read');
  expect(protectedContent()).toBeNull();
  await confirm(fixture, 3, 'confirmed after watchdog');
  expect(protectedContent()?.textContent).toBe('confirmed after watchdog');
});

it('checks the elapsed boundary on foreground return before a delayed timer can run', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  await confirm(fixture, 0, 'confirmed');
  const snapshot = model.snapshot;
  protectedContent()?.focus();

  vi.setSystemTime(clock + 20_000);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(protectedContent()).toBeNull();
  expect(document.activeElement).toBe(host.querySelector('h2'));
  expect(snapshot?.canMutate()).toBe(false);
  expect(fixture.read).toHaveBeenCalledTimes(1);
});

it('checks the live guard when a timer is suspended and wall time moves backward', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  await confirm(fixture, 0, 'confirmed');
  const snapshot = model.snapshot;
  vi.setSystemTime(clock - 10_000);
  vi.spyOn(performance, 'now').mockReturnValue(20_000);

  act(() => {
    expect(snapshot?.canMutate()).toBe(false);
  });
  expect(protectedContent()).toBeNull();
});

it.each([401, 403])(
  'closes the projection and revokes access immediately on HTTP %i',
  async (status) => {
    const fixture = authoritativeFixture();
    render(fixture);
    await confirm(fixture, 0, 'confirmed');
    const snapshot = model.snapshot;
    manualRefresh();

    await fail(fixture, 1, new HttpFailure('http', status));

    expect(protectedContent()).toBeNull();
    expect(snapshot?.signal.aborted).toBe(true);
    expect(snapshot?.canMutate()).toBe(false);
    expect(fixture.onCleanup).toHaveBeenCalledExactlyOnceWith('denied');
    expect(host.querySelector('section > button')).toBeNull();
    act(model.refresh);
    expect(fixture.read).toHaveBeenCalledTimes(2);
  },
);

it('fences a revoked login and late response even after a new login with the same identity', async () => {
  const old = authoritativeFixture();
  const next = authoritativeFixture();
  render(old);
  await confirm(old, 0, 'old projection');
  const oldGuard = model.snapshot?.canMutate;
  manualRefresh();

  act(() => {
    old.owner.abort();
  });
  expect(protectedContent()).toBeNull();
  expect(old.reads[1]?.signal.aborted).toBe(true);
  expect(old.onCleanup).toHaveBeenCalledExactlyOnceWith('denied');
  render(next);
  await confirm(next, 0, 'new projection');
  await confirm(old, 1, 'late old projection');

  expect(protectedContent()?.textContent).toBe('new projection');
  expect(oldGuard?.()).toBe(false);
  expect(next.onCleanup).not.toHaveBeenCalled();
});

it('rejects wrong scope and route confirmations and a late error from the previous route', async () => {
  const fixture = authoritativeFixture();
  const foreign = authoritativeFixture('synthetic-B');
  render(fixture);
  await confirm(fixture, 0, 'wrong account', foreign.context);
  expect(protectedContent()).toBeNull();

  manualRefresh();
  await confirm(fixture, 1, 'wrong route', { ...fixture.context, contextKey: 'route-2' });
  expect(protectedContent()).toBeNull();
  manualRefresh();
  render(fixture, 'route-2');
  expect(fixture.reads[2]?.signal.aborted).toBe(true);
  await confirm(fixture, 3, 'confirmed route-2', { ...fixture.context, contextKey: 'route-2' });
  await fail(fixture, 2, new HttpFailure('http', 403));
  expect(protectedContent()?.textContent).toBe('confirmed route-2');
  expect(fixture.onCleanup).toHaveBeenCalledExactlyOnceWith('context-change');
});

it('treats absolute session expiry as terminal and aborts the pending recovery', async () => {
  const fixture = authoritativeFixture('synthetic-A', clock + 4_000);
  render(fixture);
  await confirm(fixture, 0, 'authorized before expiry');
  manualRefresh();

  await tick(4_000);
  await confirm(fixture, 1, 'late at expiry');
  expect(host.textContent).toContain('Срок действия доступа истёк');
  expect(fixture.onCleanup).toHaveBeenCalledExactlyOnceWith('expired');
  expect(fixture.reads[1]?.signal.aborted).toBe(true);
  expect(protectedContent()).toBeNull();
});

it('does not poll, treat disconnect as confirmation, or replay a mutation on recovery', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  await confirm(fixture, 0, 'confirmed');
  const snapshot = model.snapshot;
  act(() => {
    protectedContent()?.click();
    model.degrade();
    protectedContent()?.click();
  });

  expect(snapshot?.canMutate()).toBe(false);
  await tick(19_999);
  expect(fixture.read).toHaveBeenCalledTimes(1);
  await tick(1);
  expect(protectedContent()).toBeNull();
  manualRefresh();
  await confirm(fixture, 1, 'reconciled');
  expect(fixture.read).toHaveBeenCalledTimes(2);
  expect(mutation).toHaveBeenCalledExactlyOnceWith('send');
});

it('renews freshness only after the current read confirms and never adopts a foreign result', async () => {
  const fixture = authoritativeFixture();
  const foreign = authoritativeFixture('synthetic-B');
  render(fixture);
  await confirm(fixture, 0, 'first confirmation');
  await tick(10_000);
  manualRefresh();
  await confirm(fixture, 1, 'second confirmation');

  await tick(9_999);
  manualRefresh();
  await confirm(fixture, 2, 'foreign projection', foreign.context);
  await tick(1);
  expect(protectedContent()?.textContent).toBe('second confirmation');
  expect(model.snapshot?.canMutate()).toBe(false);

  await tick(10_000);
  expect(protectedContent()).toBeNull();
  expect(fixture.onCleanup).toHaveBeenCalledExactlyOnceWith('watchdog');
});

it('consumes one queued hint after a failure without retrying on an ongoing outage', async () => {
  const fixture = authoritativeFixture();
  render(fixture);
  await confirm(fixture, 0, 'initial');
  act(() => {
    model.invalidate();
    model.invalidate();
  });
  await fail(fixture, 1, new HttpFailure('http', 503));
  expect(fixture.read).toHaveBeenCalledTimes(3);

  await fail(fixture, 2, new HttpFailure('network'));
  await tick(20_000);
  expect(fixture.read).toHaveBeenCalledTimes(3);
  expect(protectedContent()).toBeNull();
});

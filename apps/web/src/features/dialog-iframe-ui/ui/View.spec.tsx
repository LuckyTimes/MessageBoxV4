import { act, StrictMode, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createDialogIframeSession, DialogIframeView, useDialogIframe } from '../index';
import type { DialogCleanup, DialogIframeModel, DialogIframeSession } from '../index';
import type { DialogSnapshot } from '../api/requests';

const clock = Date.UTC(2026, 10, 28, 12);
const subjectA = '00000000-0000-4000-8000-000000000001';
const subjectB = '00000000-0000-4000-8000-000000000002';
const launch = { reference: '00000000-0000-4000-8000-000000000003', code: 'fixture-code' };
const token = 'fixture-bearer';
const exchangePath = '/api/v1/dialog-embed/exchange';
const snapshotPath = '/api/v1/dialog-embed/snapshot';
const expiresAt = (ms: number) => new Date(clock + ms).toISOString();

let host: HTMLDivElement;
let root: Root;
let model: DialogIframeModel;

const cleanup = vi.fn<DialogCleanup>();
const calls: {
  path: string;
  urlAtDispatch: string;
  options: RequestInit;
  pending: PromiseWithResolvers<Response>;
}[] = [];

function Harness({ session }: { session: DialogIframeSession }) {
  const current = useDialogIframe(session, cleanup);
  useLayoutEffect(() => {
    model = current;
  }, [current]);
  return (
    <DialogIframeView
      model={current}
      renderDialog={({ data }) => (
        <div id="protected">
          {data.subjectId}:{data.scopeRevision}
        </div>
      )}
    />
  );
}

function render(session: DialogIframeSession | null) {
  return act(async () => {
    root.render(<StrictMode>{session && <Harness session={session} />}</StrictMode>);
    await Promise.resolve();
  });
}

function snapshot(subjectId = subjectA, scopeRevision = 1, expiryMs = 100_000): DialogSnapshot {
  const version = {
    subject_id: subjectId,
    subject_version: 1,
    assignment_version: 0,
    dialog_generation: 1,
  };
  return {
    subjectId,
    scopeRevision,
    expiresAt: expiresAt(expiryMs),
    current: {
      ...version,
      current_group_id: null,
      claim_group_ids: [],
      responsibility: { state: 'none' },
    },
    history: {
      ...version,
      access_revision: 1,
      items: [],
      older_cursor: null,
      newer_cursor: null,
      has_more: false,
    },
    targets: [],
    candidates: [],
    requiresAck: false,
  };
}

function respond(index: number, body: unknown, status = 200) {
  return act(async () => {
    calls.at(index)?.pending.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await Promise.resolve();
  });
}

function exchange(index = 0, expiryMs = 100_000) {
  return respond(index, {
    purpose: 'dialog',
    bearer: token,
    expiresAt: expiresAt(expiryMs),
    subjectId: subjectA,
    scopeRevision: 1,
  });
}

async function openReady(session = createDialogIframeSession(launch)) {
  await render(session);
  await exchange();
  await respond(1, snapshot());
}

function tick(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

function focus() {
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
}

function protectedContent() {
  return host.querySelector('#protected');
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: URL, options: RequestInit) => {
      const pending = Promise.withResolvers<Response>();
      calls.push({ path: url.pathname, urlAtDispatch: window.location.href, pending, options });
      return pending.promise;
    }),
  );
  vi.useFakeTimers({
    toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  });
  vi.setSystemTime(clock);
  window.history.replaceState({ preserved: true }, '', '/embed/launch?code=' + launch.code);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  calls.length = 0;
  cleanup.mockClear();
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
    await Promise.resolve();
  });
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('scrubs before the only Strict Mode POST and renders only after the shared typed GET', async () => {
  const session = createDialogIframeSession(launch);
  await render(session);
  await render(session);
  expect(calls).toHaveLength(1);
  expect(calls[0]?.path).toBe(exchangePath);
  expect(new URL(calls[0]?.urlAtDispatch ?? '').search).toBe('');
  expect(window.history.state).toEqual({ preserved: true });

  await exchange();
  expect(protectedContent()).toBeNull();
  expect(calls[1]?.path).toBe(snapshotPath);
  expect(new Headers(calls[1]?.options.headers).get('Authorization')).toBe('Bearer ' + token);

  await respond(1, snapshot());
  expect(protectedContent()?.textContent).toBe(subjectA + ':1');
  expect(model.projection?.canDispatch()).toBe(true);
});

it.each([null, { ...launch, reference: 'invalid' }, { ...launch, code: 'mismatched' }])(
  'removes entry code and closes without background work when the Page pair is absent or invalid (%j)',
  async (input) => {
    await render(createDialogIframeSession(input));
    focus();
    await tick(30_000);

    expect(window.location.search).toBe('');
    expect(protectedContent()).toBeNull();
    expect(host.textContent).toContain('Откройте диалог заново');
    expect(calls).toHaveLength(0);
  },
);

it('aborts a lost exchange and never reposts it on focus, rerender, or remount', async () => {
  const session = createDialogIframeSession(launch);
  await render(session);
  await tick(20_000);
  focus();
  await render(null);
  await render(session);
  await render(createDialogIframeSession(launch));
  await exchange();

  expect(calls.map(({ path }) => path)).toEqual([exchangePath]);
  expect(calls[0]?.options.signal?.aborted).toBe(true);
  expect(protectedContent()).toBeNull();
  expect(host.textContent).toContain('Откройте диалог заново');
});

it('deduplicates poll, focus, and manual reads and renews only a confirmed projection', async () => {
  await openReady();
  const previous = model.projection;
  await tick(4_999);
  expect(calls).toHaveLength(2);
  await tick(1);
  focus();
  act(() => {
    model.refresh();
  });
  expect(calls).toHaveLength(3);
  expect(previous?.canDispatch()).toBe(false);

  await respond(2, snapshot());
  expect(model.projection?.scope).toBe(previous?.scope);
  expect(previous?.canDispatch()).toBe(false);
  expect(model.projection?.canDispatch()).toBe(true);
  expect(cleanup).not.toHaveBeenCalled();
});

it('disables dispatch on failure and masks at 20s without accepting the aborted read', async () => {
  await openReady();
  const previous = model.projection;
  await tick(5_000);
  await respond(2, {}, 503);
  expect(previous?.canDispatch()).toBe(false);
  expect(protectedContent()).not.toBeNull();
  await tick(15_000);

  expect(protectedContent()).toBeNull();
  expect(calls[3]?.options.signal?.aborted).toBe(true);
  expect(cleanup).toHaveBeenCalledExactlyOnceWith({ scope: previous?.scope, reason: 'watchdog' });
  await respond(3, snapshot(subjectB, 2));
  expect(protectedContent()).toBeNull();

  await respond(4, snapshot());
  expect(model.projection?.scope).not.toBe(previous?.scope);
  expect(previous?.canDispatch()).toBe(false);
});

it('replaces the released identity only with a higher authoritative revision', async () => {
  await openReady();
  const previous = model.projection;
  await tick(5_000);
  await respond(2, snapshot(subjectB, 2));

  expect(cleanup).toHaveBeenCalledExactlyOnceWith({
    scope: previous?.scope,
    reason: 'scope-change',
  });
  expect(previous?.scope.accessScope.signal.aborted).toBe(true);
  expect(previous?.canDispatch()).toBe(false);
  expect(protectedContent()?.textContent).toBe(subjectB + ':2');

  await tick(5_000);
  await respond(3, snapshot());
  expect(protectedContent()?.textContent).toBe(subjectB + ':2');
  expect(model.projection?.canDispatch()).toBe(false);
});

it('masks a conflict and reads the revision again without repeating an action', async () => {
  await openReady();
  const released = model.projection?.scope;
  await tick(5_000);
  await respond(2, {}, 409);
  expect(protectedContent()).toBeNull();
  expect(cleanup).toHaveBeenCalledExactlyOnceWith({ scope: released, reason: 'conflict' });

  act(() => {
    model.refresh();
  });
  await respond(3, snapshot(subjectB, 2));
  expect(protectedContent()?.textContent).toBe(subjectB + ':2');
});

it.each([401, 403, 404, 410])('closes and stops polling on HTTP %s', async (status) => {
  await openReady();
  const released = model.projection?.scope;
  await tick(5_000);
  await respond(2, {}, status);
  focus();
  await tick(30_000);

  expect(protectedContent()).toBeNull();
  expect(cleanup).toHaveBeenCalledExactlyOnceWith({
    scope: released,
    reason: status === 410 ? 'expired' : 'denied',
  });
  expect(calls).toHaveLength(3);
});

it('fences a late snapshot after explicit revocation', async () => {
  const session = createDialogIframeSession(launch);
  await render(session);
  await exchange();
  await respond(1, snapshot());
  const previous = model.projection;
  await tick(5_000);
  act(() => {
    session.revoke();
  });
  await respond(2, snapshot(subjectB, 2));

  expect(protectedContent()).toBeNull();
  expect(calls[2]?.options.signal?.aborted).toBe(true);
  expect(previous?.canDispatch()).toBe(false);
  expect(cleanup).toHaveBeenCalledExactlyOnceWith({ scope: previous?.scope, reason: 'denied' });
});

it('uses the earlier expiry even if a later response attempts to extend it', async () => {
  await render(createDialogIframeSession(launch));
  await exchange(0, 17_000);
  await respond(1, snapshot(subjectA, 1, 8_000));
  const released = model.projection?.scope;
  await tick(5_000);
  await respond(2, snapshot());
  await tick(3_000);

  expect(protectedContent()).toBeNull();
  expect(cleanup).toHaveBeenCalledExactlyOnceWith({ scope: released, reason: 'expired' });
});

it('ignores the old exchange response after Page replaces the session', async () => {
  await render(createDialogIframeSession(launch));
  await render(createDialogIframeSession(null));
  await exchange();

  expect(calls[0]?.options.signal?.aborted).toBe(true);
  expect(calls).toHaveLength(1);
  expect(protectedContent()).toBeNull();
  expect(host.textContent).toContain('Откройте диалог заново');
});

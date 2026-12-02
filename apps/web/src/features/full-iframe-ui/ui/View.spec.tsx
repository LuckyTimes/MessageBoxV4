import { StrictMode, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HttpFailure } from '#shared/api';
import type { MessageBoxCurrentAccessResponse } from '@app/contracts';
import { createCabinetSession, FullIframeView } from '../index';
import type { CabinetSession, CabinetSessionOptions } from '../index';

const clock = Date.UTC(2026, 10, 28, 12);
const reference = '00000000-0000-4000-8000-000000000001';
const tenantId = '00000000-0000-4000-8000-000000000002';
const userId = '00000000-0000-4000-8000-000000000003';
const membershipId = '00000000-0000-4000-8000-000000000004';
const launch = { reference, code: 'synthetic-single-use' };
const principal = {
  tenantId,
  userId,
  membershipId,
  sessionId: reference,
  authKind: 'full_iframe',
  role: 'manager',
  membershipRevision: '2',
  accessRevision: 3,
};
const access = {
  role: 'manager',
  hasOwnerGrant: false,
  groupIds: [],
  sendPolicy: { mode: 'selected', accountIds: [] },
  configVersion: 1,
  accessRevision: 3,
} satisfies MessageBoxCurrentAccessResponse;

const controller = () => Promise.withResolvers<Response>();
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const issued = (lifetime = 120_000) => ({
  purpose: 'cabinet',
  bearer: 'synthetic-private-bearer',
  principal,
  expiresAt: new Date(clock + lifetime).toISOString(),
});

let host: HTMLDivElement;
let root: Root;
let network: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(clock);
  network = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', network);
  window.history.replaceState(
    null,
    '',
    '/synthetic-cabinet?keep=1#code=synthetic-single-use&tab=1',
  );
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await settle(() => {
    root.unmount();
  });
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function fixture(overrides: Partial<CabinetSessionOptions> = {}) {
  const pending = controller();
  const onCleanup = vi.fn<NonNullable<CabinetSessionOptions['onCleanup']>>();
  const confirmCurrent = vi.fn<CabinetSessionOptions['confirmCurrent']>().mockResolvedValue(access);
  network.mockImplementationOnce(() => pending.promise);
  const session = createCabinetSession({ launch, confirmCurrent, onCleanup, ...overrides });
  return { session, pending, confirmCurrent, onCleanup };
}

function mount(session: CabinetSession) {
  return settle(() => {
    root.render(
      <StrictMode>
        <FullIframeView session={session}>
          {({ principal: current }) => <p id="protected">{current.tenantId}</p>}
        </FullIframeView>
      </StrictMode>,
    );
  });
}

const content = () => host.querySelector('#protected');
function settle(work: () => void) {
  return act(async () => {
    work();
    await Promise.resolve();
  });
}
function resolve<T>(pending: PromiseWithResolvers<T>, value: T) {
  return settle(() => {
    pending.resolve(value);
  });
}
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('scrubs before async, exchanges once in StrictMode and only renders confirmed membership', async () => {
  const read = Promise.withResolvers<unknown>();
  const { session, pending } = fixture({ confirmCurrent: () => read.promise });
  expect(window.location.href).not.toContain(launch.code);
  expect(window.location.hash).toBe('#tab=1');
  expect(window.location.search).toBe('?keep=1');
  await mount(session);
  expect(network).toHaveBeenCalledTimes(1);
  await resolve(pending, reply(issued()));
  expect(content()).toBeNull();
  await resolve(read, access);
  await mount(session);
  expect(content()?.textContent).toBe(tenantId);
  expect(network).toHaveBeenCalledTimes(1);
  const state = session.getSnapshot();
  expect(state).toMatchObject({ status: 'ready', projection: { principal, access } });
  expect(JSON.stringify(state)).not.toContain(issued().bearer);
});

it('uses a scoped single-flight GET and denies an actual current error without alternate auth', async () => {
  const { session, pending } = fixture({
    confirmCurrent: (current) => {
      const first = current();
      expect(current()).toBe(first);
      return first;
    },
  });
  network.mockResolvedValueOnce(reply({}, 403));
  await mount(session);
  await resolve(pending, reply(issued()));
  const [url, init] = network.mock.calls[1] ?? [];
  if (!(url instanceof URL)) throw new Error('expected URL instance');
  expect(url.pathname).toBe('/api/v1/cabinet-sso/current');
  expect(init?.credentials).toBe('omit');
  expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + issued().bearer);
  expect(new Headers(init?.headers).has('Origin')).toBe(false);
  expect(session.getSnapshot()).toEqual({ status: 'denied' });
  expect(content()).toBeNull();
  await tick(30_000);
  expect(network).toHaveBeenCalledTimes(2);
});

it.each([
  ['forged tenant claim', { ...launch, tenantId }, '#code=synthetic-single-use'],
  ['wrong code', launch, '#code=different'],
  ['duplicate code', launch, '#code=synthetic-single-use&code=synthetic-single-use'],
  ['query code', launch, '?code=synthetic-single-use#code=synthetic-single-use'],
  ['missing code', launch, ''],
])('fails closed for %s and removes code', async (_name, input, suffix) => {
  window.history.replaceState(null, '', '/synthetic-cabinet' + suffix);
  const { session } = fixture({ launch: input });
  await mount(session);
  expect(session.getSnapshot()).toEqual({ status: 'launch_required' });
  expect(window.location.href).not.toContain('code=');
  expect(network).not.toHaveBeenCalled();
});

it('keeps access closed if the URL cannot be scrubbed', async () => {
  vi.spyOn(window.history, 'replaceState').mockImplementationOnce(() => {
    throw new Error('synthetic history failure');
  });
  const { session } = fixture();
  await mount(session);
  expect(session.getSnapshot()).toEqual({ status: 'error' });
  expect(network).not.toHaveBeenCalled();
});

it.each([
  ['dialog purpose', { ...issued(), purpose: 'dialog' }],
  ['platform role', { ...issued(), principal: { ...principal, role: 'platform_admin' } }],
  ['extra exchange field', { ...issued(), tenant: 'synthetic-forged' }],
  ['empty bearer', { ...issued(), bearer: '' }],
])('rejects a successful response containing %s', async (_name, response) => {
  const { session, confirmCurrent, pending } = fixture();
  await mount(session);
  await resolve(pending, reply(response));
  expect(session.getSnapshot()).toEqual({ status: 'unknown' });
  expect(confirmCurrent).not.toHaveBeenCalled();
  expect(content()).toBeNull();
});

it.each([
  [403, 'denied'],
  [410, 'expired'],
])('does not repeat a denied exchange, HTTP %s', async (status, expected) => {
  const { session, pending } = fixture();
  await mount(session);
  await resolve(pending, reply({}, status));
  await tick(30_000);
  expect(session.getSnapshot()).toEqual({ status: expected });
  expect(network).toHaveBeenCalledTimes(1);
});

it('does not retry a lost exchange response or restart with the scrubbed pair', async () => {
  const { session, pending, confirmCurrent } = fixture();
  await mount(session);
  await settle(() => {
    pending.reject(new TypeError('synthetic lost reply'));
  });
  await tick(30_000);
  expect(session.getSnapshot()).toEqual({ status: 'unknown' });
  const replacement = createCabinetSession({ launch, confirmCurrent });
  await mount(replacement);
  expect(replacement.getSnapshot()).toEqual({ status: 'launch_required' });
  expect(network).toHaveBeenCalledTimes(1);
});

it.each([
  ['stale revision', { ...access, accessRevision: 2 }],
  ['changed role', { ...access, role: 'supervisor' }],
  ['new revision', { ...access, accessRevision: 4 }],
])('closes an issued snapshot after %s', async (_name, response) => {
  const { session, pending, confirmCurrent, onCleanup } = fixture();
  await mount(session);
  await resolve(pending, reply(issued()));
  confirmCurrent.mockResolvedValueOnce(response);
  expect(content()).not.toBeNull();
  await tick(5_000);
  expect(content()).toBeNull();
  expect(session.getSnapshot()).toEqual({ status: 'revoked' });
  expect(onCleanup).toHaveBeenCalledTimes(1);
});

it('disables dispatch after lost confirmation and clears the snapshot at the watchdog', async () => {
  const { session, pending, confirmCurrent, onCleanup } = fixture();
  await mount(session);
  await resolve(pending, reply(issued()));
  const state = session.getSnapshot();
  if (state.status !== 'ready') throw new Error('expected a confirmed snapshot');
  expect(state.projection.canDispatch()).toBe(true);
  confirmCurrent.mockRejectedValue(new HttpFailure('network'));
  await tick(5_000);
  expect(state.projection.canDispatch()).toBe(false);
  await tick(15_000);
  expect(content()).toBeNull();
  expect(state.projection.scope.signal.aborted).toBe(true);
  expect(onCleanup).toHaveBeenCalledWith(state.projection.scope, 'unknown');
});

it('expires before a stalled confirmation can restore protected content', async () => {
  const { session, pending, confirmCurrent } = fixture();
  await mount(session);
  await resolve(pending, reply(issued(6_000)));
  const late = Promise.withResolvers<unknown>();
  confirmCurrent.mockReturnValueOnce(late.promise);
  await tick(6_000);
  await resolve(late, access);
  expect(content()).toBeNull();
  expect(session.getSnapshot()).toEqual({ status: 'expired' });
  expect(confirmCurrent.mock.calls[1]?.[1].aborted).toBe(true);
});

it('pagehide closes the scope and fences an exchange that resolves after abort', async () => {
  const { session, pending, confirmCurrent, onCleanup } = fixture();
  await mount(session);
  await settle(() => {
    window.dispatchEvent(new Event('pagehide'));
  });
  await resolve(pending, reply(issued()));
  expect(session.getSnapshot()).toEqual({ status: 'disposed' });
  expect(confirmCurrent).not.toHaveBeenCalled();
  expect(onCleanup).toHaveBeenCalledTimes(1);
  expect(onCleanup.mock.calls[0]?.[0].signal.aborted).toBe(true);
  expect(onCleanup.mock.calls[0]?.[1]).toBe('disposed');
});

it('a new owner fences the previous confirmation and a late reader cannot use its closure', async () => {
  const late = Promise.withResolvers<unknown>();
  const { session, pending, confirmCurrent } = fixture();
  confirmCurrent.mockImplementationOnce(() => late.promise);
  await mount(session);
  await resolve(pending, reply(issued()));
  const otherLaunch = { ...launch, code: 'synthetic-replacement' };
  window.history.replaceState(null, '', '/synthetic-cabinet#code=' + otherLaunch.code);
  const other = fixture({ launch: otherLaunch });
  await mount(other.session);
  await resolve(late, access);
  const previousRead = confirmCurrent.mock.calls[0]?.[0];
  await expect(previousRead?.()).rejects.toMatchObject({ kind: 'closed' });
  expect(content()).toBeNull();
  const otherPrincipal = { ...principal, tenantId: reference };
  await resolve(other.pending, reply({ ...issued(), principal: otherPrincipal }));
  expect(content()?.textContent).toBe(reference);
  expect(session.getSnapshot()).toEqual({ status: 'disposed' });
});

it.each([
  [200, 'logged_out'],
  [503, 'logout_unknown'],
])('clears the scope before logout HTTP %s and never replays logout', async (status, expected) => {
  const { session, pending, onCleanup } = fixture();
  const server = controller();
  network.mockImplementationOnce(() => server.promise);
  await mount(session);
  await resolve(pending, reply(issued()));
  await settle(() => {
    host.querySelector('button')?.click();
  });
  expect(content()).toBeNull();
  expect(session.getSnapshot()).toEqual({ status: 'logging_out' });
  expect(onCleanup).toHaveBeenCalledTimes(1);
  await session.logout();
  await resolve(server, reply({ state: 'revoked' }, status));
  expect(session.getSnapshot()).toEqual({ status: expected });
  expect(network).toHaveBeenCalledTimes(2);
});

it('pagehide before the first mount discards the captured launch', async () => {
  const { session } = fixture();
  window.dispatchEvent(new Event('pagehide'));
  await mount(session);
  expect(session.getSnapshot()).toEqual({ status: 'disposed' });
  expect(network).not.toHaveBeenCalled();
});

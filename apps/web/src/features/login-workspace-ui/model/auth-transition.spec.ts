import { expect, it, vi } from 'vitest';
import type { MessageBoxLocalSessionResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import type { LocalAuthRequests } from '../api/requests';
import { AuthTransition, type AuthenticatedLocalSession } from './auth-transition';

const input = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  email: 'user@example.invalid',
  password: 'synthetic-password-only',
};
const signedIn: AuthenticatedLocalSession = {
  state: 'authenticated',
  csrfToken: 's'.repeat(43),
  expiresAt: '2027-01-01T00:00:00Z',
  principal: {
    tenantId: input.tenantId,
    userId: '22222222-2222-4222-8222-222222222222',
    membershipId: '33333333-3333-4333-8333-333333333333',
    sessionId: '44444444-4444-4444-8444-444444444444',
    authKind: 'local_cookie',
    purpose: 'cabinet',
    role: 'manager',
    hasOwnerGrant: false,
    membershipRevision: '1',
    credentialRevision: '1',
    authRevision: '1',
  },
};
function fixture() {
  const requests = {
    session: vi.fn<LocalAuthRequests['session']>().mockResolvedValue({ state: 'anonymous' }),
    bootstrap: vi.fn<LocalAuthRequests['bootstrap']>().mockResolvedValue({
      state: 'anonymous',
      csrfToken: 'b'.repeat(43),
    }),
    login: vi.fn<LocalAuthRequests['login']>().mockResolvedValue(signedIn),
    logout: vi.fn<LocalAuthRequests['logout']>().mockResolvedValue({
      state: 'anonymous',
      revocation: 'confirmed',
    }),
  };
  const callbacks = { onAuthenticated: vi.fn(), onClose: vi.fn() };
  return { requests, callbacks, lane: new AuthTransition({ requests, ...callbacks }) };
}
async function signedOut(lane: AuthTransition): Promise<void> {
  await lane.restore(new AbortController().signal);
}

it('accepts only the current restored server session for the app callback', async () => {
  const f = fixture();
  f.requests.session.mockResolvedValue(signedIn);
  await signedOut(f.lane);
  expect(f.callbacks.onAuthenticated).toHaveBeenCalledWith(signedIn);
  expect(f.lane.getSnapshot().phase).toBe('ready');
  f.lane.dispose();
});
it('starts one login and captures input before mutation scheduling and bootstrap', async () => {
  const f = fixture();
  await signedOut(f.lane);
  const bootstrap = Promise.withResolvers<{ state: 'anonymous'; csrfToken: string }>();
  f.requests.bootstrap.mockReturnValue(bootstrap.promise);
  const mutable = { ...input };
  const intent = f.lane.prepareLogin(mutable);
  expect(intent).not.toBeNull();
  mutable.tenantId = '55555555-5555-4555-8555-555555555555';
  const login = f.lane.login(intent);
  expect(f.lane.prepareLogin(input)).toBeNull();
  bootstrap.resolve({ state: 'anonymous', csrfToken: 'b'.repeat(43) });
  await login;
  expect(f.requests.login).toHaveBeenCalledTimes(1);
  expect(f.requests.login.mock.calls[0]?.[0].tenantId).toBe(input.tenantId);
  f.lane.dispose();
});
it('closes immediately during login and compensates only after the original known response', async () => {
  const f = fixture();
  await signedOut(f.lane);
  const pending = Promise.withResolvers<MessageBoxLocalSessionResponse>();
  f.requests.login.mockReturnValue(pending.promise);
  const intent = f.lane.prepareLogin(input);
  const login = f.lane.login(intent);
  await Promise.resolve();
  expect(f.requests.login).toHaveBeenCalledTimes(1);
  expect(f.lane.requestClose()).toBe('deferred');
  expect(f.lane.getSnapshot().session).toBeNull();
  expect(f.lane.prepareLogin(input)).toBeNull();
  expect(f.requests.logout).not.toHaveBeenCalled();
  pending.resolve(signedIn);
  await login;
  expect(f.callbacks.onAuthenticated).not.toHaveBeenCalled();
  expect(f.requests.logout).toHaveBeenCalledWith(signedIn.csrfToken, expect.any(AbortSignal));
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'signed-out', revocation: 'confirmed' });
  f.lane.dispose();
});
it('does not send login if close was requested before its bootstrap settled', async () => {
  const f = fixture();
  await signedOut(f.lane);
  const pending = Promise.withResolvers<{ state: 'anonymous'; csrfToken: string }>();
  f.requests.bootstrap.mockReturnValue(pending.promise);
  const intent = f.lane.prepareLogin(input);
  const login = f.lane.login(intent);
  f.lane.requestClose();
  pending.resolve({ state: 'anonymous', csrfToken: 'b'.repeat(43) });
  await login;
  expect(f.requests.login).not.toHaveBeenCalled();
  expect(f.requests.logout).not.toHaveBeenCalled();
  expect(f.lane.getSnapshot().revocation).not.toBe('confirmed');
  f.lane.dispose();
});
it('keeps unknown login outcome closed without automatic retry or restore', async () => {
  const f = fixture();
  await signedOut(f.lane);
  f.requests.login.mockRejectedValue(new HttpFailure('network'));
  const intent = f.lane.prepareLogin(input);
  await f.lane.login(intent);
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'uncertain', session: null });
  expect(f.lane.prepareLogin(input)).toBeNull();
  expect(f.requests.login).toHaveBeenCalledTimes(1);
  expect(f.requests.session).toHaveBeenCalledTimes(1);
  expect(f.callbacks.onAuthenticated).not.toHaveBeenCalled();
  f.lane.dispose();
});
it('keeps logout failure unconfirmed and old protected state closed', async () => {
  const f = fixture();
  f.requests.session.mockResolvedValue(signedIn);
  await signedOut(f.lane);
  f.requests.logout.mockRejectedValue(new HttpFailure('network'));
  expect(f.lane.requestClose()).toBe('logout');
  expect(f.callbacks.onClose).toHaveBeenCalledTimes(1);
  expect(f.lane.getSnapshot().session).toBeNull();
  await f.lane.logout();
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'uncertain', revocation: 'unconfirmed' });
  expect(f.requests.logout).toHaveBeenCalledTimes(1);
  expect(f.requests.session).toHaveBeenCalledTimes(1);
  f.lane.dispose();
});
it('discards restore that settles after local close', async () => {
  const f = fixture();
  const pending = Promise.withResolvers<MessageBoxLocalSessionResponse>();
  f.requests.session.mockReturnValue(pending.promise);
  const restoring = f.lane.restore(new AbortController().signal);
  await Promise.resolve();
  expect(f.requests.session).toHaveBeenCalledTimes(1);
  f.lane.requestClose();
  pending.resolve(signedIn);
  await restoring;
  expect(f.callbacks.onAuthenticated).not.toHaveBeenCalled();
  expect(f.lane.getSnapshot().session).toBeNull();
  f.lane.dispose();
});
it('does not publish late login or claim compensation after actual unmount', async () => {
  const f = fixture();
  await signedOut(f.lane);
  const pending = Promise.withResolvers<MessageBoxLocalSessionResponse>();
  f.requests.login.mockReturnValue(pending.promise);
  const intent = f.lane.prepareLogin(input);
  const login = f.lane.login(intent);
  await Promise.resolve();
  f.lane.dispose();
  pending.resolve(signedIn);
  await login;
  expect(f.callbacks.onAuthenticated).not.toHaveBeenCalled();
  expect(f.requests.logout).not.toHaveBeenCalled();
});

it('gives an effect replacement a fresh lane with explicit uncertainty for unfinished login', async () => {
  const f = fixture();
  await signedOut(f.lane);
  const pending = Promise.withResolvers<MessageBoxLocalSessionResponse>();
  f.requests.login.mockReturnValue(pending.promise);
  const intent = f.lane.prepareLogin(input);
  const original = f.lane.login(intent);
  await Promise.resolve();
  const replacement = new AuthTransition({
    requests: f.requests,
    ...f.callbacks,
    resume: f.lane.dispose(),
  });
  expect(replacement.getSnapshot().phase).toBe('uncertain');
  expect(replacement.prepareLogin(input)).toBeNull();
  expect(f.requests.login).toHaveBeenCalledTimes(1);
  pending.resolve(signedIn);
  await original;
  expect(f.callbacks.onAuthenticated).not.toHaveBeenCalled();
  await replacement.restore(new AbortController().signal);
  expect(replacement.getSnapshot().phase).toBe('signed-out');
  expect(f.requests.bootstrap).toHaveBeenCalledTimes(1);
  replacement.dispose();
});

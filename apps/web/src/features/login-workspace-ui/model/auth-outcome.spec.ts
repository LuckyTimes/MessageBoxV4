import { expect, it, vi } from 'vitest';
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

it('explains rate limits safely without rendering server error text', async () => {
  const f = fixture();
  await signedOut(f.lane);
  f.requests.login.mockRejectedValue(new HttpFailure('http', 429, 'RATE_LIMITED'));
  const intent = f.lane.prepareLogin(input);
  await f.lane.login(intent);
  expect(f.lane.getSnapshot().phase).toBe('error');
  expect(f.lane.getSnapshot().message).toContain('Слишком много попыток');
  f.lane.dispose();
});

it('allows a new explicit attempt after a known wrong-login rejection', async () => {
  const f = fixture();
  await signedOut(f.lane);
  f.requests.login.mockRejectedValue(new HttpFailure('http', 401, 'SESSION_UNAVAILABLE'));
  const intent = f.lane.prepareLogin(input);
  await f.lane.login(intent);
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'error', session: null });
  expect(f.lane.getSnapshot().message).toContain('Проверьте организацию');
  expect(f.lane.prepareLogin(input)).not.toBeNull();
  f.lane.dispose();
});
it('keeps a post-login dependency failure uncertain rather than blindly repeating', async () => {
  const f = fixture();
  await signedOut(f.lane);
  f.requests.login.mockRejectedValue(new HttpFailure('http', 503, 'DEPENDENCY_UNAVAILABLE'));
  const intent = f.lane.prepareLogin(input);
  await f.lane.login(intent);
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'uncertain', session: null });
  expect(f.lane.getSnapshot().message).toContain('Сервис временно недоступен');
  expect(f.lane.prepareLogin(input)).toBeNull();
  expect(f.requests.login).toHaveBeenCalledTimes(1);
  f.lane.dispose();
});

it('classifies explicit unknown commit at HTTP409 without retry or restore', async () => {
  const f = fixture();
  await signedOut(f.lane);
  f.requests.login.mockRejectedValue(new HttpFailure('http', 409, 'COMMAND_OUTCOME_UNKNOWN'));
  const intent = f.lane.prepareLogin(input);
  await f.lane.login(intent);
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'uncertain', session: null });
  expect(f.lane.prepareLogin(input)).toBeNull();
  expect(f.requests.bootstrap).toHaveBeenCalledTimes(1);
  expect(f.requests.login).toHaveBeenCalledTimes(1);
  expect(f.requests.session).toHaveBeenCalledTimes(1);
  expect(f.callbacks.onAuthenticated).not.toHaveBeenCalled();
  f.lane.dispose();
});
it('retires a ready session before publishing an actual session401 denial', async () => {
  const f = fixture();
  f.requests.session
    .mockResolvedValueOnce(signedIn)
    .mockRejectedValueOnce(new HttpFailure('http', 401, 'SESSION_UNAVAILABLE'));
  await signedOut(f.lane);
  expect(f.lane.getSnapshot().phase).toBe('ready');
  const restoring = f.lane.restore(new AbortController().signal);
  expect(f.callbacks.onClose).toHaveBeenCalledTimes(1);
  expect(f.lane.getSnapshot().session).toBeNull();
  await restoring;
  expect(f.lane.getSnapshot()).toMatchObject({ phase: 'error', session: null, canLogout: false });
  expect(f.callbacks.onAuthenticated).toHaveBeenCalledTimes(1);
  f.lane.dispose();
});

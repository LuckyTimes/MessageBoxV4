import { MessageBoxLivenessResponse, type MessageBoxLocalSessionResponse } from '@app/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  HttpFailure,
  requestJson,
  requestLocalBootstrap,
  requestLocalLogin,
  requestLocalLogout,
  requestLocalSession,
} from './http-client';

const fetchMock = vi.fn<typeof fetch>();
const csrf = 's'.repeat(43);
const loginInput = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  email: 'user@example.invalid',
  password: 'synthetic-password-only',
};
function signal(): AbortSignal {
  return new AbortController().signal;
}
function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
function authenticated(): MessageBoxLocalSessionResponse {
  return {
    state: 'authenticated',
    csrfToken: csrf,
    expiresAt: '2027-01-01T00:00:00Z',
    principal: {
      tenantId: loginInput.tenantId,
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
}
beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://messagebox.test' } });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

it('restores an anonymous session without inventing a protected scope', async () => {
  fetchMock.mockResolvedValue(json({ state: 'anonymous' }));
  await expect(requestLocalSession({ signal: signal() })).resolves.toEqual({ state: 'anonymous' });
  expect(fetchMock).toHaveBeenCalledWith(
    new URL('https://messagebox.test/api/v1/auth/session'),
    expect.objectContaining({ credentials: 'same-origin', redirect: 'error', method: 'GET' }),
  );
});
it('keeps ordinary JSON requests closed when scope is null', async () => {
  await expect(
    requestJson({
      endpoint: '/v1/probe',
      scope: null,
      credentials: { mode: 'local' },
      schema: MessageBoxLivenessResponse,
    }),
  ).rejects.toMatchObject({ kind: 'closed' });
  expect(fetchMock).not.toHaveBeenCalled();
});
it('uses only the fixed local session route even when an object carries unrelated options', async () => {
  fetchMock.mockResolvedValue(json({ state: 'anonymous' }));
  await requestLocalSession(
    Object.assign(
      { signal: signal() },
      {
        endpoint: '/v1/contacts',
        credentials: { mode: 'bearer', token: 'synthetic' },
      },
    ),
  );
  expect(fetchMock.mock.calls[0]?.[0]).toEqual(
    new URL('https://messagebox.test/api/v1/auth/session'),
  );
  const init = fetchMock.mock.calls[0]?.[1];
  expect(init?.credentials).toBe('same-origin');
  expect(new Headers(init?.headers).has('Authorization')).toBe(false);
});
it('allocates only the fixed bootstrap contract with no bearer or client principal', async () => {
  fetchMock.mockResolvedValue(json({ state: 'anonymous', csrfToken: csrf }));
  await expect(requestLocalBootstrap({ signal: signal() })).resolves.toEqual({
    state: 'anonymous',
    csrfToken: csrf,
  });
  expect(fetchMock.mock.calls[0]?.[0]).toEqual(
    new URL('https://messagebox.test/api/v1/auth/bootstrap'),
  );
});
it('submits only the strict tenant candidate credentials and bootstrap CSRF', async () => {
  fetchMock.mockResolvedValue(json(authenticated()));
  await requestLocalLogin({ signal: signal(), input: loginInput, csrfToken: csrf });
  const init = fetchMock.mock.calls[0]?.[1];
  expect(init?.method).toBe('POST');
  expect(init?.credentials).toBe('same-origin');
  const body = init?.body;
  if (typeof body !== 'string') throw new Error('Expected JSON request body.');
  expect(JSON.parse(body)).toEqual(loginInput);
  expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe(csrf);
  expect(new Headers(init?.headers).has('Authorization')).toBe(false);
});
it('rejects missing mutation CSRF before dispatch', async () => {
  await expect(requestLocalLogout({ signal: signal(), csrfToken: '' })).rejects.toMatchObject({
    kind: 'closed',
  });
  expect(fetchMock).not.toHaveBeenCalled();
});
it('sends an empty logout command and requires confirmed server revocation', async () => {
  fetchMock.mockResolvedValue(json({ state: 'anonymous', revocation: 'confirmed' }));
  await expect(requestLocalLogout({ signal: signal(), csrfToken: csrf })).resolves.toEqual({
    state: 'anonymous',
    revocation: 'confirmed',
  });
  expect(fetchMock.mock.calls[0]?.[0]).toEqual(
    new URL('https://messagebox.test/api/v1/auth/logout'),
  );
  expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{}');
});
it('does not accept anonymous JSON as confirmed logout', async () => {
  fetchMock.mockResolvedValue(json({ state: 'anonymous' }));
  await expect(requestLocalLogout({ signal: signal(), csrfToken: csrf })).rejects.toMatchObject({
    kind: 'protocol',
    status: 200,
  });
});
it('rejects a late auth body if cancellation was ignored by transport', async () => {
  const pending = Promise.withResolvers<Response>();
  const controller = new AbortController();
  fetchMock.mockReturnValue(pending.promise);
  const request = requestLocalSession({ signal: controller.signal });
  controller.abort();
  pending.resolve(json(authenticated()));
  await expect(request).rejects.toMatchObject({ kind: 'cancelled' });
});
it('does not send a pre-aborted auth request', async () => {
  await expect(requestLocalBootstrap({ signal: AbortSignal.abort() })).rejects.toMatchObject({
    kind: 'cancelled',
  });
  expect(fetchMock).not.toHaveBeenCalled();
});
it('preserves safe HTTP errors without exposing raw server messages', async () => {
  fetchMock.mockResolvedValue(
    json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: 'private text must not be shown',
          correlationId: '55555555-5555-4555-8555-555555555555',
        },
      },
      429,
    ),
  );
  await expect(requestLocalSession({ signal: signal() })).rejects.toMatchObject({
    kind: 'http',
    status: 429,
    code: 'RATE_LIMITED',
    message: 'Запрос не выполнен.',
  });
});
it('does not retry a login after network failure', async () => {
  fetchMock.mockRejectedValue(new TypeError('network'));
  await expect(
    requestLocalLogin({
      signal: signal(),
      input: loginInput,
      csrfToken: csrf,
    }),
  ).rejects.toBeInstanceOf(HttpFailure);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('rejects HTML before exposing an auth response', async () => {
  fetchMock.mockResolvedValue(
    new Response('<html>error</html>', {
      headers: { 'Content-Type': 'text/html' },
    }),
  );
  await expect(requestLocalSession({ signal: signal() })).rejects.toMatchObject({
    kind: 'protocol',
  });
});
it('rejects an invented principal role as a protocol failure', async () => {
  fetchMock.mockResolvedValue(
    json({
      state: 'authenticated',
      csrfToken: csrf,
      expiresAt: '2027-01-01T00:00:00Z',
      principal: { role: 'platform_admin' },
    }),
  );
  await expect(requestLocalSession({ signal: signal() })).rejects.toMatchObject({
    kind: 'protocol',
  });
});

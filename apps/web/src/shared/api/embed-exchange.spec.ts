// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpFailure, requestCabinetSsoExchange, requestDialogEmbedExchange } from '#shared/api';

const origin = 'https://example.test';
const reference = 'abcdef00-0000-4000-8000-000000000001';
const code = 'synthetic-single-use-code';
const input = { reference, code };
const credential = { bearer: 'synthetic-response', expiresAt: '2027-01-01T00:00:00Z' };
const dialog = { ...credential, purpose: 'dialog', subjectId: reference, scopeRevision: 1 };
const cabinet = {
  ...credential,
  purpose: 'cabinet',
  principal: {
    tenantId: reference,
    userId: reference,
    membershipId: reference,
    sessionId: reference,
    authKind: 'full_iframe',
    role: 'manager',
    membershipRevision: '1',
    accessRevision: 1,
  },
};

const jsonHeaders = { 'Content-Type': 'application/json' };
const fetchMock = vi.fn<typeof fetch>();

function options(signal = new AbortController().signal) {
  return { input, scope: { identity: 'synthetic-profile', signal } };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: jsonHeaders });
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', '/api');
  vi.stubGlobal('window', { location: { origin } });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('one-time iframe exchange', () => {
  it.each([
    ['dialog', requestDialogEmbedExchange, '/api/v1/dialog-embed/exchange', dialog],
    ['cabinet', requestCabinetSsoExchange, '/api/v1/cabinet-sso/exchange', cabinet],
  ] as const)(
    'posts only the validated %s body to the closed route',
    async (_, request, path, data) => {
      const response = json(data);
      fetchMock.mockResolvedValue(response);

      await expect(request(options())).resolves.toEqual(data);

      expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
        new URL(path, origin),
        expect.objectContaining({
          method: 'POST',
          mode: 'same-origin',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrer: '',
          body: JSON.stringify(input),
        }),
      );
      expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers)).toEqual(
        new Headers({ ...jsonHeaders, Accept: 'application/json' }),
      );
      expect(response.bodyUsed).toBe(true);
    },
  );

  it('keeps routing and headers closed to extra runtime options', async () => {
    fetchMock.mockResolvedValue(json(dialog));
    const override = {
      ...options(),
      endpoint: '/v1/elsewhere?injected=true',
      method: 'GET',
      baseUrl: 'https://unapproved.example/api',
      headers: { Authorization: 'synthetic-override' },
      credentials: { mode: 'local', csrf: 'synthetic-override' },
    };

    await expect(requestDialogEmbedExchange(override)).resolves.toEqual(dialog);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toEqual(new URL('/api/v1/dialog-embed/exchange', origin));
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit' });
    expect(new Headers(init?.headers).has('authorization')).toBe(false);
  });

  it.each([
    'https://different.example.test/api',
    'https://example.test:444/api',
    'http://example.test/api',
    '/api/v1',
    '/alternate',
    '/api?query=denied',
    '/api#fragment',
  ])('rejects the configured base %s before dispatch', async (base) => {
    vi.stubEnv('VITE_API_URL', base);

    await expect(requestCabinetSsoExchange(options())).rejects.toMatchObject({
      kind: 'configuration',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    { ...input, reference: 'invalid-reference' },
    { ...input, code: '' },
    { ...input, code: 'x'.repeat(257) },
    { ...input, code, parentOrigin: 'https://example.test' },
  ])('rejects out-of-contract input %#: no credential reflection', async (invalidInput) => {
    await expect(
      requestDialogEmbedExchange({ ...options(), input: invalidInput }),
    ).rejects.toMatchObject({ kind: 'configuration', message: 'Запрос не выполнен.' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([cabinet, { ...dialog, extra: code }])(
    'rejects a dialog response outside its schema (%#)',
    async (data) => {
      fetchMock.mockResolvedValue(json(data));

      await expect(requestDialogEmbedExchange(options())).rejects.toMatchObject({
        kind: 'protocol',
        status: 200,
        message: 'Запрос не выполнен.',
      });
    },
  );

  it('retains the safe server code without reflecting a credential', async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: 'LAUNCH_UNAVAILABLE', message: code, correlationId: reference } }, 410),
    );

    await expect(requestCabinetSsoExchange(options())).rejects.toMatchObject({
      kind: 'http',
      status: 410,
      code: 'LAUNCH_UNAVAILABLE',
      message: 'Запрос не выполнен.',
    });
  });

  it('requires a live bootstrap scope', async () => {
    await expect(requestDialogEmbedExchange({ ...options(), scope: null })).rejects.toMatchObject({
      kind: 'closed',
    });
    await expect(requestCabinetSsoExchange(options(AbortSignal.abort()))).rejects.toMatchObject({
      kind: 'cancelled',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('discards an unread late response after the profile changes', async () => {
    const controller = new AbortController();
    const oldResponse = Promise.withResolvers<Response>();
    const cancel = vi.fn();
    const pull = vi.fn();
    fetchMock.mockReturnValueOnce(oldResponse.promise).mockResolvedValueOnce(json(cabinet));
    const previous = requestDialogEmbedExchange(options(controller.signal));

    controller.abort();
    const next = requestCabinetSsoExchange({
      ...options(),
      scope: { identity: 'other-profile', signal: new AbortController().signal },
    });
    const body = new ReadableStream({ pull, cancel }, { highWaterMark: 0 });
    oldResponse.resolve(new Response(body, { headers: jsonHeaders }));

    await expect(previous).rejects.toMatchObject({ kind: 'cancelled' });
    await expect(next).resolves.toEqual(cabinet);
    expect(pull).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('discards a success body that finishes after caller cancellation', async () => {
    const controller = new AbortController();
    const reading = Promise.withResolvers<undefined>();
    const text = Promise.withResolvers<string>();
    const response = json(dialog);
    vi.spyOn(response, 'text').mockImplementation(() => {
      reading.resolve(undefined);
      return text.promise;
    });
    fetchMock.mockResolvedValue(response);
    const pending = requestDialogEmbedExchange({ ...options(), signal: controller.signal });
    await reading.promise;

    controller.abort();
    text.resolve(JSON.stringify(dialog));

    await expect(pending).rejects.toMatchObject({ kind: 'cancelled' });
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('does not retry after the caller times out', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(() => {
      const timeout = new DOMException(code, 'TimeoutError');
      controller.abort(timeout);
      return Promise.reject(timeout);
    });

    await expect(
      requestCabinetSsoExchange({ ...options(), signal: controller.signal }),
    ).rejects.toMatchObject({ kind: 'cancelled', message: 'Запрос отменён.' });
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('reports a network or redirect error without replay or cause', async () => {
    fetchMock.mockRejectedValue(new TypeError(code));

    const failure = requestCabinetSsoExchange(options());
    await expect(failure).rejects.toBeInstanceOf(HttpFailure);
    await expect(failure).rejects.toMatchObject({
      kind: 'network',
      message: 'Запрос не выполнен.',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

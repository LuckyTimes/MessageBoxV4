// @vitest-environment node

import { MessageBoxLivenessResponse } from '@app/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestEmpty, requestJson, requestMultipartJson, requestPrivateBlob } from '#shared/api';

const fetchMock = vi.fn<typeof fetch>();
function options() {
  return {
    endpoint: '/v1/probe',
    scope: { identity: 'validated-A', signal: new AbortController().signal },
    credentials: { mode: 'bearer', token: 'synthetic' } as const,
    schema: MessageBoxLivenessResponse,
  };
}
const cookie = { mode: 'local', csrf: 'synthetic-csrf' } as const;
const png = { 'Content-Type': 'image/png' };
const blobLimits = { contentTypes: ['image/png'], maxBytes: 3 };
const uploadOptions = () => ({ ...options(), credentials: cookie, body: new FormData() });
const blobOptions = () => ({ ...options(), credentials: cookie, ...blobLimits });

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const dialog = '/v1/dialog-embed';
const attachment = dialog + '/attachments/00000000-0000-4000-8000-000000000001';
const revisionHeader = 'X-MessageBox-Scope-Revision';

describe('HTTP boundary', () => {
  it('forwards the revision on the scoped JSON, upload and content transports', async () => {
    const input = { ...options(), scopeRevision: 7 };
    fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));
    fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));
    fetchMock.mockResolvedValueOnce(new Response('abc', { headers: png }));

    await requestJson({ ...input, endpoint: dialog + '/transfer', method: 'POST' });
    await requestMultipartJson({
      ...input,
      endpoint: dialog + '/attachments',
      body: new FormData(),
    });
    await requestPrivateBlob({ ...input, ...blobLimits, endpoint: attachment + '/content' });

    expect(
      fetchMock.mock.calls.map(([, init]) => new Headers(init?.headers).get(revisionHeader)),
    ).toEqual(['7', '7', '7']);
    expect(fetchMock.mock.calls.map(([, init]) => init?.credentials)).toEqual([
      'omit',
      'omit',
      'omit',
    ]);
  });
  it('parses a matching contract and never sends bearer cookies', async () => {
    fetchMock.mockResolvedValue(Response.json({ status: 'ok' }));
    await expect(requestJson(options())).resolves.toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://example.test/api/v1/probe'),
      expect.objectContaining({ credentials: 'omit', redirect: 'error' }),
    );
  });
  it('does not dispatch without current access', async () => {
    const request = requestJson({ ...options(), scope: null });
    await expect(request).rejects.toMatchObject({ kind: 'closed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rejects a late response when fetch ignores cancellation', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(() => {
      controller.abort();
      return Promise.resolve(new Response('{"status":"ok"}'));
    });
    await expect(
      requestJson({ ...options(), scope: { identity: 'A', signal: controller.signal } }),
    ).rejects.toMatchObject({ kind: 'cancelled' });
  });
  it('does not replay a mutation after a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('network'));
    const request = requestJson({ ...options(), method: 'POST' });
    await expect(request).rejects.toMatchObject({ kind: 'network' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('requires CSRF material for a cookie mutation', async () => {
    await expect(
      requestJson({ ...options(), method: 'POST', credentials: { mode: 'local' } }),
    ).rejects.toMatchObject({ kind: 'closed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('accepts only an explicit empty 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(requestEmpty(options())).resolves.toBeUndefined();
  });
  it('rejects JSON null as empty success', async () => {
    fetchMock.mockResolvedValue(Response.json(null));
    await expect(requestEmpty(options())).rejects.toMatchObject({ kind: 'protocol' });
  });
  it.each([
    ['HTML', '<html/>', 'text/html'],
    ['malformed JSON', '{', 'application/json'],
    ['a schema mismatch', '{"status":"unknown"}', 'application/json'],
  ])('rejects %s as JSON success', async (_, body, contentType) => {
    fetchMock.mockResolvedValue(new Response(body, { headers: { 'Content-Type': contentType } }));
    await expect(requestJson(options())).rejects.toMatchObject({ kind: 'protocol' });
  });
  it('rejects endpoint escapes before sending credentials', async () => {
    const request = requestJson({ ...options(), endpoint: '/v1/../../other' });
    await expect(request).rejects.toMatchObject({ kind: 'configuration' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('response and credential fences', () => {
  it.each([
    ['JSON', () => requestJson(options())],
    ['multipart', () => requestMultipartJson(uploadOptions())],
    ['private Blob', () => requestPrivateBlob(blobOptions())],
  ] as const)('retains safe HTTP code without exposing raw message on %s', async (_, request) => {
    const error = {
      code: 'ACCESS_DENIED',
      message: 'do not expose',
      correlationId: '00000000-0000-4000-8000-000000000001',
    };
    fetchMock.mockResolvedValue(Response.json({ error }, { status: 403 }));
    await expect(request()).rejects.toMatchObject({
      kind: 'http',
      status: 403,
      code: 'ACCESS_DENIED',
      message: 'Запрос не выполнен.',
    });
  });
  it('rejects unknown error codes as protocol failures', async () => {
    const error = { code: 'UNKNOWN', message: 'unsafe' };
    fetchMock.mockResolvedValue(Response.json({ error }, { status: 401 }));
    await expect(requestJson(options())).rejects.toMatchObject({ kind: 'protocol', status: 401 });
  });
  it('does not dispatch a pre-aborted request', async () => {
    await expect(requestJson({ ...options(), signal: AbortSignal.abort() })).rejects.toMatchObject({
      kind: 'cancelled',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('uses an explicit alternate API base without a duplicate prefix', async () => {
    fetchMock.mockResolvedValue(Response.json({ status: 'ok' }));
    await requestJson({ ...options(), baseUrl: 'https://api.example.test/service' });
    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://api.example.test/service/v1/probe'),
      expect.objectContaining({ credentials: 'omit' }),
    );
  });
  it.each([
    { baseUrl: 'https://api.example.test/api', credentials: cookie },
    { endpoint: dialog + '/history', credentials: cookie, scopeRevision: 7 },
    { endpoint: '/v1/messages', scopeRevision: 7 },
    { endpoint: dialog + '/history', baseUrl: 'https://other.test/api', scopeRevision: 7 },
    { endpoint: dialog + '/history', scopeRevision: 1.5 },
  ])(
    'refuses to dispatch a request with unsupported credentials or revision %j',
    async (overrides) => {
      await expect(requestJson({ ...options(), ...overrides })).rejects.toMatchObject({
        kind: 'configuration',
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
  it('sends local CSRF with same-origin cookies and no bearer', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await requestEmpty({
      ...options(),
      method: 'DELETE',
      credentials: cookie,
      body: { kind: 'document' },
    });
    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(init?.credentials).toBe('same-origin');
    expect(init?.body).toBe('{"kind":"document"}');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('X-CSRF-Token')).toBe(cookie.csrf);
    expect(headers.has('Authorization')).toBe(false);
    expect(headers.has(revisionHeader)).toBe(false);
  });
});

describe('multipart JSON', () => {
  it('passes FormData unchanged and validates the JSON result', async () => {
    const input = uploadOptions();
    input.body.set('control', '{"kind":"document"}');
    input.body.set('file', new Blob(['x'], { type: 'text/plain' }), 'note.txt');
    fetchMock.mockResolvedValue(Response.json({ status: 'ok' }));

    await expect(requestMultipartJson(input)).resolves.toEqual({ status: 'ok' });

    const init = fetchMock.mock.calls[0]?.[1];
    const sent = new Headers(init?.headers);
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', redirect: 'error' });
    expect(init?.body).toBe(input.body);
    expect(sent.get('X-CSRF-Token')).toBe(cookie.csrf);
    expect(sent.has('Content-Type')).toBe(false);
    const request = new Request('https://example.test/api/v1/probe', init);
    expect(request.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=.+/);
    expect((await request.formData()).get('control')).toBe('{"kind":"document"}');
  });

  it('blocks multipart without CSRF before fetch', async () => {
    const request = requestMultipartJson({ ...uploadOptions(), credentials: { mode: 'local' } });
    await expect(request).rejects.toMatchObject({ kind: 'closed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a multipart mutation once when its outcome is unknown', async () => {
    fetchMock.mockRejectedValue(new TypeError('connection interrupted'));
    await expect(requestMultipartJson(uploadOptions())).rejects.toMatchObject({ kind: 'network' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('private Blob', () => {
  it('returns bounded bytes and a safe filename using a no-store cookie GET', async () => {
    const headers = {
      'Content-Type': 'Image/PNG; example=1',
      'Content-Length': '3',
      'Content-Disposition': 'inline; filename="fallback.png"; filename*=UTF-8\'\'%D1%8F%2F.png',
    };
    fetchMock.mockResolvedValue(new Response('abc', { headers }));

    const { blob, filename } = await requestPrivateBlob(blobOptions());

    expect(blob.type).toBe('image/png');
    expect(await blob.text()).toBe('abc');
    expect(filename).toBe('я_.png');
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init).toMatchObject({ method: 'GET', credentials: 'same-origin', cache: 'no-store' });
    expect(new Headers(init?.headers).get('Accept')).toBe('image/png, application/json');
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
  });

  it.each([
    ['an external URL', { endpoint: 'https://external.example/v1/content' }],
    ['an unapproved scheme', { baseUrl: 'blob:https://example.test/id' }],
    ['a different origin', { baseUrl: 'https://external.example/api' }],
    ['bearer credentials', { credentials: { mode: 'bearer', token: 'synthetic' } }],
    ['an unbounded length', { maxBytes: Infinity }],
    ['a wildcard MIME', { contentTypes: ['image/*'] }],
  ] as const)('blocks %s before fetch', async (_, delta) => {
    const request = requestPrivateBlob({ ...blobOptions(), ...delta });
    await expect(request).rejects.toMatchObject({ kind: 'configuration' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['unexpected media type', { 'Content-Type': 'text/html' }, 200],
    ['oversized declared length', { ...png, 'Content-Length': '4' }, 200],
    ['malformed declared length', { ...png, 'Content-Length': '3e0' }, 200],
    ['partial representation', png, 206],
  ] as const)('cancels the unread stream for %s', async (_, headers, status) => {
    const cancel = vi.fn();
    const pull = vi.fn();
    const body = new ReadableStream({ pull, cancel }, { highWaterMark: 0 });
    fetchMock.mockResolvedValue(new Response(body, { headers, status }));

    const request = requestPrivateBlob(blobOptions());
    await expect(request).rejects.toMatchObject({ kind: 'protocol', status });
    expect(pull).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it.each([
    ['empty content', '', png],
    ['a truncated body', 'ab', { ...png, 'Content-Length': '3' }],
    ['a body larger than its declared length', 'abc', { ...png, 'Content-Length': '2' }],
  ] as const)('refuses %s', async (_, contents, headers) => {
    fetchMock.mockResolvedValue(new Response(contents, { headers }));
    const request = requestPrivateBlob(blobOptions());
    await expect(request).rejects.toMatchObject({ kind: 'protocol', status: 200 });
  });

  it('stops reading an oversized stream without Content-Length', async () => {
    const cancel = vi.fn();
    const pull = vi.fn((reader: ReadableStreamDefaultController<Uint8Array>) => {
      reader.enqueue(Uint8Array.of(1, 2));
    });
    const body = new ReadableStream({ pull, cancel }, { highWaterMark: 0 });
    fetchMock.mockResolvedValue(new Response(body, { headers: png }));

    const request = requestPrivateBlob(blobOptions());
    await expect(request).rejects.toMatchObject({ kind: 'protocol', status: 200 });
    expect(pull).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('separates a failed stream read from cancellation', async () => {
    const body = new ReadableStream({
      pull(stream) {
        stream.error(new Error('stream error'));
      },
    });
    fetchMock.mockResolvedValue(new Response(body, { headers: png }));
    const request = requestPrivateBlob(blobOptions());
    await expect(request).rejects.toMatchObject({ kind: 'network', status: 200 });
  });

  it.each([
    ['scope', (signal: AbortSignal) => ({ scope: { identity: 'validated-A', signal } })],
    ['caller', (signal: AbortSignal) => ({ signal })],
  ] as const)('cancels a pending stream on %s abort', async (_, bind) => {
    const controller = new AbortController();
    const reading = Promise.withResolvers<undefined>();
    const cancel = vi.fn();
    const pull = () => {
      reading.resolve(undefined);
    };
    const body = new ReadableStream({ pull, cancel }, { highWaterMark: 0 });
    fetchMock.mockResolvedValue(new Response(body, { headers: png }));

    const pending = requestPrivateBlob({ ...blobOptions(), ...bind(controller.signal) });
    await reading.promise;
    controller.abort();

    await expect(pending).rejects.toMatchObject({ kind: 'cancelled' });
    expect(cancel).toHaveBeenCalledOnce();
  });
});

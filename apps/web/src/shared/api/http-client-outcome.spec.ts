// @vitest-environment node

import { MessageBoxLivenessResponse } from '@app/contracts';
import { afterEach, expect, it, vi } from 'vitest';
import { requestJson, requestMultipartJson, requestPrivateBlob } from '#shared/api';

const subject = '/v1/subjects/00000000-0000-4000-8000-000000000001';
const deletion = subject + '/deletion-command-outcome';
const outgoing = '/v1/messages/outgoing-outcome?subject_id=synthetic';
const header = 'X-MessageBox-Original-Idempotency-Key';
const key = 'c3ludGhldGlj';
const local = { mode: 'local', csrf: 'synthetic' } as const;
const bearer = { mode: 'bearer', token: 'synthetic' } as const;

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  [deletion, 'GET', local, key],
  [outgoing, 'GET', bearer, key],
  [deletion, 'POST', local, null],
  [outgoing, 'POST', local, null],
  [deletion, 'GET', bearer, null],
  [deletion + '?operation=purge', 'GET', local, null],
  [subject + '/deletion-preview', 'GET', local, null],
  [deletion.replace('subjects', 'Subjects'), 'GET', local, null],
  ['/v1/subjects/invalid/deletion-command-outcome', 'GET', local, null],
] as const)(
  'scopes the original key on %s using %s and %j',
  async (endpoint, method, credentials, expected) => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ status: 'ok' }));
    vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
    vi.stubGlobal('fetch', fetchMock);

    await requestJson({
      endpoint,
      method,
      credentials,
      scope: { identity: 'synthetic-access', signal: new AbortController().signal },
      schema: MessageBoxLivenessResponse,
      originalSendKey: key,
    });

    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get(header)).toBe(expected);
  },
);

const recordingKey = '00000000-0000-4000-8000-000000000002';
const sessionId = '00000000-0000-4000-8000-000000000003';
const voice =
  subject +
  '/voice-recordings/00000000-0000-4000-8000-000000000004/00000000-0000-4000-8000-000000000005';
const query = '?session_id=' + sessionId + '&dialog_generation=8&assignment_version=2';

function voiceRequest() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
  vi.stubGlobal('fetch', fetchMock);
  const input = {
    endpoint: voice + query,
    credentials: bearer,
    scope: { identity: 'synthetic-access', signal: new AbortController().signal },
    schema: MessageBoxLivenessResponse,
    scopeRevision: 7,
    originalSendKey: btoa(recordingKey),
  };
  return { input, fetchMock };
}

it('forwards the original Voice key only as a header on the same-origin scoped read', async () => {
  const { input, fetchMock } = voiceRequest();
  fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));

  await requestJson(input);

  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toEqual(new URL('https://example.test/api' + voice + query));
  expect(init).toMatchObject({ method: 'GET', credentials: 'omit', redirect: 'error' });
  expect(new Headers(init?.headers).get(header)).toBe(btoa(recordingKey));
  expect(new Headers(init?.headers).get('X-MessageBox-Scope-Revision')).toBe('7');
});

it.each([
  { originalSendKey: recordingKey },
  { originalSendKey: '_'.repeat(48) },
  { originalSendKey: undefined },
  { baseUrl: 'https://other.test/api' },
  { credentials: local },
  { endpoint: voice + '/cancel' + query },
  { endpoint: voice + '/' + query },
  { endpoint: voice.replace('subjects/', 'subjects/./') + query },
])('refuses an inadmissible scoped Voice read %j', async (overrides) => {
  const { input, fetchMock } = voiceRequest();

  await expect(requestJson({ ...input, ...overrides })).rejects.toMatchObject({
    kind: 'configuration',
  });

  expect(fetchMock).not.toHaveBeenCalled();
});

it('recovers a lost scoped Voice preparation response with one read and no second upload', async () => {
  const { input, fetchMock } = voiceRequest();
  const body = new FormData();
  body.set(
    'control',
    JSON.stringify({
      key: recordingKey,
      session_id: sessionId,
      dialog_generation: 8,
      assignment_version: 2,
      kind: 'voice',
    }),
  );
  fetchMock.mockRejectedValueOnce(new TypeError('network'));
  fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));

  await expect(requestMultipartJson({ ...input, endpoint: voice, body })).resolves.toEqual({
    status: 'ok',
  });

  expect(
    fetchMock.mock.calls.map(([url, init]) => [
      url instanceof URL ? url.href : url,
      init?.method,
      new Headers(init?.headers).get(header),
    ]),
  ).toEqual([
    ['https://example.test/api' + voice, 'POST', null],
    ['https://example.test/api' + voice + query, 'GET', btoa(recordingKey)],
  ]);
});

const dialog = '/v1/dialog-embed';
const story = dialog + '/stories/' + recordingKey;
const revisionHeader = 'X-MessageBox-Scope-Revision';

it.each([
  dialog + '/bind-targets?conversationId=' + recordingKey,
  dialog + '/community/tree?accountId=' + recordingKey,
  dialog + '/stories',
  story,
])('attaches the revision on the scoped GET %s', async (endpoint) => {
  const { input, fetchMock } = voiceRequest();
  fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));

  await requestJson({ ...input, endpoint });

  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toEqual(new URL('https://example.test/api' + endpoint));
  expect(init).toMatchObject({ method: 'GET', credentials: 'omit', redirect: 'error' });
  expect(new Headers(init?.headers).get(revisionHeader)).toBe('7');
  expect(new Headers(init?.headers).has(header)).toBe(false);
});

it.each([dialog + '/avatar', story + '/content'])(
  'attaches the revision on a private content GET %s',
  async (endpoint) => {
    const { input, fetchMock } = voiceRequest();
    fetchMock.mockResolvedValueOnce(
      new Response('abc', { headers: { 'Content-Type': 'image/png' } }),
    );

    const { blob } = await requestPrivateBlob({
      ...input,
      endpoint,
      contentTypes: ['image/png'],
      maxBytes: 3,
    });

    expect(await blob.text()).toBe('abc');
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init).toMatchObject({ method: 'GET', credentials: 'omit', cache: 'no-store' });
    expect(new Headers(init?.headers).get(revisionHeader)).toBe('7');
    expect(new Headers(init?.headers).has(header)).toBe(false);
  },
);

it.each([
  { endpoint: dialog + '/bind-targets', method: 'POST' as const, scopeRevision: 7 },
  { endpoint: dialog + '/community/tree', baseUrl: 'https://other.test/api', scopeRevision: 7 },
  { endpoint: dialog + '/community/../bind-targets', scopeRevision: 7 },
  { endpoint: dialog + '/stories/', scopeRevision: 7 },
  { endpoint: dialog + '/stories/invalid', scopeRevision: 7 },
  { endpoint: story + '/content', scopeRevision: 7 },
  { endpoint: dialog + '/avatar', scopeRevision: 7 },
])('rejects a request outside the scoped routes %j', async (overrides) => {
  const { input, fetchMock } = voiceRequest();

  await expect(requestJson({ ...input, ...overrides })).rejects.toMatchObject({
    kind: 'configuration',
  });

  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  subject + '/session',
  subject + '/deletion-preview?operation=archive',
  subject + '/deletion-preview?operation=purge',
  deletion,
])('reads %s in the frame and sends a key only for its outcome', async (endpoint) => {
  const { input, fetchMock } = voiceRequest();
  fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));
  await requestJson({ ...input, endpoint });
  const init = fetchMock.mock.calls[0]?.[1];
  expect(init?.credentials).toBe('omit');
  const headers = new Headers(init?.headers);
  expect(headers.get(revisionHeader)).toBe('7');
  expect(headers.get(header)).toBe(endpoint === deletion ? input.originalSendKey : null);
});
it.each([
  subject + '/read',
  subject + '/session-commands',
  subject + '/channel-consents',
  subject + '/deletion-commands',
  '/v1/calls/control',
  '/v1/calls/control/query',
  '/v1/calls/media/ticket',
  '/v1/calls/media/renew',
])('binds %s to the frame revision without ambient credentials', async (endpoint) => {
  const { input, fetchMock } = voiceRequest();
  fetchMock.mockResolvedValueOnce(Response.json({ status: 'ok' }));
  await requestJson({ ...input, endpoint, method: 'POST', body: {} });
  const init = fetchMock.mock.calls[0]?.[1];
  expect(init?.credentials).toBe('omit');
  const headers = new Headers(init?.headers);
  expect(headers.get(revisionHeader)).toBe('7');
  expect(headers.has(header)).toBe(false);
  expect(headers.has('X-CSRF-Token')).toBe(false);
});
it.each([
  subject + '/channel-consents',
  subject + '/session?',
  subject + '/session-commands',
  subject + '/deletion-preview',
  subject + '/deletion-preview?operation=purge&operation=archive',
  deletion + '?key=x',
  '/v1/calls/control/query',
])('rejects a scoped GET outside the approved routes at %s', async (endpoint) => {
  const { input, fetchMock } = voiceRequest();
  await expect(requestJson({ ...input, endpoint })).rejects.toMatchObject({
    kind: 'configuration',
  });
  expect(fetchMock).not.toHaveBeenCalled();
});

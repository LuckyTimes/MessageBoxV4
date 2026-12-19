// @vitest-environment node

import { MessageBoxLivenessResponse } from '@app/contracts';
import { expect, it, vi } from 'vitest';
import { createWorkspaceReadSchedule, requestJson } from '#shared/api';

it('queues competing local reads without delaying commands or dispatching a cancelled read', async () => {
  const pending = Promise.withResolvers<Response>();
  const fetchMock = vi.fn<typeof fetch>();
  const scope = {
    identity: 'local-inbox',
    signal: new AbortController().signal,
    schedule: createWorkspaceReadSchedule(),
  };
  const options = {
    scope,
    credentials: { mode: 'local', csrf: 'synthetic' } as const,
    schema: MessageBoxLivenessResponse,
  };
  const cancelled = new AbortController();
  vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementationOnce(() => pending.promise);
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({ status: 'ok' })));
  try {
    const list = requestJson({ ...options, endpoint: '/v1/subjects?mode=all' });
    await Promise.resolve();
    const catalog = requestJson({ ...options, endpoint: '/v1/provider-accounts?limit=100' });
    const history = requestJson({
      ...options,
      endpoint: '/v1/subjects/1/history',
      signal: cancelled.signal,
    });
    await requestJson({ ...options, method: 'POST', endpoint: '/v1/commands' });
    cancelled.abort();
    const active = fetchMock.mock.calls.map(([url]) => (url instanceof URL ? url.href : url));
    pending.resolve(Response.json({ status: 'ok' }));

    await expect(history).rejects.toMatchObject({ kind: 'cancelled' });
    await Promise.all([list, catalog]);
    expect(active).toEqual([
      'https://example.test/api/v1/subjects?mode=all',
      'https://example.test/api/v1/commands',
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Page } from './index';

it('owns the platform query provider when mounted without a cabinet or outer provider', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify({ state: 'anonymous' }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => {
      root.render(<Page mode="platform" />);
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Вход администратора платформы');
    });
    expect(container.textContent).not.toContain('Создать клиентский кабинет');
    expect(
      fetchMock.mock.calls.every(([input]) =>
        (input instanceof Request ? input.url : input.toString()).endsWith(
          '/api/v1/platform/auth/session',
        ),
      ),
    ).toBe(true);
  } finally {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    container.remove();
    vi.unstubAllGlobals();
  }
});

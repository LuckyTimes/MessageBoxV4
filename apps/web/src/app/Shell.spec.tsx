import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Shell } from './Shell';
it('keeps navigation and content reachable with a skip target', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(
      <Shell
        navigation={
          <nav aria-label="Разделы">
            <a href="/messages">Сообщения</a>
          </nav>
        }
      >
        <button>Отправить</button>
      </Shell>,
    );
  });
  expect(container.querySelector('main')?.id).toBe('messagebox-content');
  expect(container.querySelector('a')?.getAttribute('href')).toBe('#messagebox-content');
  expect(container.querySelector('button')?.textContent).toBe('Отправить');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
  vi.unstubAllGlobals();
});

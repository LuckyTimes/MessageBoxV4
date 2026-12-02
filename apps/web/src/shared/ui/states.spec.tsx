import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { State } from './State';
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it('announces loading once and never offers a retry during loading', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(<State kind="loading" message="Загрузка" retry={vi.fn()} />);
  });
  expect(container.querySelectorAll('[aria-live]')).toHaveLength(1);
  expect(container.querySelector('[role="status"]')).toBeNull();
  expect(container.querySelector('button')).toBeNull();
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});
it('keeps uncertain outcome explicit and delegates a single retry', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const retry = vi.fn();
  await act(async () => {
    await Promise.resolve();
    root.render(<State kind="uncertain" message="Результат неизвестен" retry={retry} />);
  });
  container.querySelector('button')?.click();
  expect(retry).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain('Результат неизвестен');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});

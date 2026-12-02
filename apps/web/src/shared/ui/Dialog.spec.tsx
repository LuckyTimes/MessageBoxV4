import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it('names the modal and prevents close while its operation is busy', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const close = vi.fn();
  await act(async () => {
    await Promise.resolve();
    root.render(
      <Dialog open={false} busy title="Перенести" onClose={close}>
        Содержимое
      </Dialog>,
    );
  });
  const dialog = container.querySelector('dialog');
  expect(dialog?.getAttribute('aria-labelledby')).toBe(container.querySelector('h2')?.id);
  dialog?.dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true }));
  container.querySelector('button')?.click();
  expect(close).not.toHaveBeenCalled();
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});

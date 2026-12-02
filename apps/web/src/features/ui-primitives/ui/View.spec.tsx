import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { View } from './View';
it('keeps appearance selectors labelled and delegates the changed selection', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const change = vi.fn();
  await act(async () => {
    await Promise.resolve();
    root.render(
      <View
        theme="gray"
        accent="pine"
        themes={['gray', 'contrast']}
        accents={['pine']}
        onChange={change}
      />,
    );
  });
  const select = container.querySelector('select');
  if (!select) throw new Error('missing select');
  expect(container.querySelector('label')?.htmlFor).toBe(select.id);
  await act(async () => {
    await Promise.resolve();
    select.value = 'contrast';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(change).toHaveBeenCalledExactlyOnceWith({ theme: 'contrast', accent: 'pine' });
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
  vi.unstubAllGlobals();
});

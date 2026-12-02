import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { AccessContext, Providers } from '../providers';
import { parseAppearance, defaultAppearance } from './appearance';
import { ThemeProvider, useTheme } from './ThemeProvider';
function Controls(): React.JSX.Element {
  const { appearance, change } = useTheme();
  return (
    <button
      onClick={() => {
        change({ theme: 'gray', accent: 'cobalt' });
      }}
    >
      {appearance.theme}/{appearance.accent}
    </button>
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it.each([null, [], 'bad', 5])('falls back safely for invalid preference %j', (value) => {
  expect(parseAppearance(value)).toEqual(defaultAppearance);
});
it('falls back independently for one invalid field', () => {
  expect(parseAppearance({ theme: 'light', accent: 'cobalt' })).toEqual({
    theme: 'warm-light-v2',
    accent: 'cobalt',
  });
});
it('retains selection in memory when both storage operations fail', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('denied');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('denied');
  });
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(
      <ThemeProvider mode="full-frame">
        <Controls />
      </ThemeProvider>,
    );
  });
  await act(async () => {
    await Promise.resolve();
    container.querySelector('button')?.click();
  });
  expect(container.textContent).toBe('gray/cobalt');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});
it('never accesses cabinet storage or changes appearance in dialog mode', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const read = vi.spyOn(Storage.prototype, 'getItem');
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(
      <ThemeProvider mode="dialog">
        <Controls />
      </ThemeProvider>,
    );
  });
  await act(async () => {
    await Promise.resolve();
    container.querySelector('button')?.click();
  });
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  expect(container.textContent).toBe('warm-light-v2/pine');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});

it('persists only validated appearance fields under the appearance key', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(
      <ThemeProvider mode="cabinet">
        <Controls />
      </ThemeProvider>,
    );
  });
  await act(async () => {
    await Promise.resolve();
    container.querySelector('button')?.click();
  });
  expect(write).toHaveBeenCalledExactlyOnceWith(
    'messagebox.appearance.v1',
    JSON.stringify({ theme: 'gray', accent: 'cobalt' }),
  );
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});

it('preserves mounted child state across appearance changes', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(
      <ThemeProvider mode="cabinet">
        <Controls />
        <input aria-label="Черновик" defaultValue="synthetic draft" />
      </ThemeProvider>,
    );
  });
  const input = container.querySelector('input');
  await act(async () => {
    await Promise.resolve();
    container.querySelector('button')?.click();
  });
  expect(container.querySelector('input')).toBe(input);
  expect(input?.value).toBe('synthetic draft');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});

it('updates the open cabinet content from its outer appearance even when storage is denied', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('denied');
  });
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('denied');
  });
  const container = document.createElement('div');
  const root = createRoot(container);
  const context = new AccessContext('cabinet');

  await act(async () => {
    root.render(
      <Providers context={null}>
        <Controls />
        <Providers context={context}>
          <Controls />
        </Providers>
      </Providers>,
    );
    await Promise.resolve();
  });
  const [outer, protectedControl] = container.querySelectorAll('button');
  expect(protectedControl?.textContent).toBe('warm-light-v2/pine');
  await act(async () => {
    outer?.click();
    await Promise.resolve();
  });

  expect(outer?.textContent).toBe('gray/cobalt');
  expect(protectedControl?.textContent).toBe('gray/cobalt');
  expect(container.querySelectorAll('button')[1]).toBe(protectedControl);
  expect(protectedControl?.closest('[data-mb-theme]')?.getAttribute('data-mb-theme')).toBe('gray');
  expect(protectedControl?.closest('[data-mb-accent]')?.getAttribute('data-mb-accent')).toBe('cobalt');
  expect(write).toHaveBeenCalledTimes(1);
  await act(async () => {
    root.unmount();
    await Promise.resolve();
  });
});

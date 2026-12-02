import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { AccessContext, Providers, useAccessContext } from './providers';

describe('access cache lifecycle', () => {
  it('isolates the same resource in distinct validated contexts', () => {
    const first = new AccessContext('tenant-A-user-1-revision-1');
    const second = new AccessContext('tenant-B-user-1-revision-1');
    first.queryClient.setQueryData(first.queryKey(['dialog', 'same']), 'private-A');
    expect(second.queryClient.getQueryData(second.queryKey(['dialog', 'same']))).toBeUndefined();
    first.retire();
    second.retire();
  });
  it('retires access and removes private query and mutation state', () => {
    const context = new AccessContext('A');
    context.queryClient.setQueryData(context.queryKey(['dialog', 'one']), 'private');
    context.retire();
    expect(context.scope.signal.aborted).toBe(true);
    expect(context.queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(context.queryClient.getMutationCache().getAll()).toHaveLength(0);
  });
});

function AccessView(): React.JSX.Element {
  const context = useAccessContext();
  return <span>{context?.scope.identity ?? 'closed'}</span>;
}

describe('mounted provider', () => {
  it('keeps the client for same-context render and retires replaced access', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    const root = createRoot(container);
    const first = new AccessContext('A');
    const second = new AccessContext('B');
    first.queryClient.setQueryData(first.queryKey(['same']), 'private-A');
    await act(async () => {
      await Promise.resolve();
      root.render(
        <Providers context={first}>
          <AccessView />
        </Providers>,
      );
    });
    await act(async () => {
      await Promise.resolve();
      root.render(
        <Providers context={first}>
          <AccessView />
        </Providers>,
      );
    });
    expect(first.queryClient.getQueryData(first.queryKey(['same']))).toBe('private-A');
    await act(async () => {
      await Promise.resolve();
      root.render(
        <Providers context={second}>
          <AccessView />
        </Providers>,
      );
    });
    expect(first.scope.signal.aborted).toBe(true);
    expect(first.queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(container.textContent).toBe('B');
    await act(async () => {
      await Promise.resolve();
      second.retire();
    });
    expect(container.textContent).toBe('closed');
    await act(async () => {
      await Promise.resolve();
      root.unmount();
    });
    vi.unstubAllGlobals();
  });
});

describe('explicit caller ownership', () => {
  it('keeps caller context through StrictMode replay until its real owner retires it', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    const root = createRoot(container);
    const context = new AccessContext('actual-caller-generation');
    await act(async () => {
      root.render(
        <StrictMode>
          <Providers context={context} disposalOwner="caller">
            <AccessView />
          </Providers>
        </StrictMode>,
      );

      await Promise.resolve();
    });
    expect(context.scope.signal.aborted).toBe(false);
    expect(container.textContent).toBe('actual-caller-generation');
    await act(async () => {
      context.retire();
      await Promise.resolve();
    });
    expect(container.textContent).toBe('closed');
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    vi.unstubAllGlobals();
  });
});

import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MessageBoxLocalSessionResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CabinetLifetime } from './cabinet-lifetime';
import { CabinetSession } from './cabinet-session';
import { useAccessContext, type AccessContext } from './providers';

function session(userId = '00000000-0000-4000-8000-000000000002'): AuthenticatedLocalSession {
  const value = MessageBoxLocalSessionResponse.parse({
    state: 'authenticated',
    csrfToken: 'c'.repeat(43),
    expiresAt: '2030-01-01T00:00:00.000Z',
    principal: {
      tenantId: '00000000-0000-4000-8000-000000000001',
      userId,
      membershipId: '00000000-0000-4000-8000-000000000003',
      sessionId: '00000000-0000-4000-8000-000000000004',
      authKind: 'local_cookie',
      purpose: 'cabinet',
      role: 'manager',
      hasOwnerGrant: false,
      membershipRevision: '1',
      credentialRevision: '1',
      authRevision: '1',
    },
  });
  if (value.state !== 'authenticated') throw new Error('Invalid synthetic session.');
  return value;
}
function activeContext(lifetime: CabinetLifetime): AccessContext {
  const context = lifetime.getSnapshot().context;
  if (!context) throw new Error('Expected active cancellation context.');
  return context;
}
function ProtectedProbe({ contexts }: { contexts: AccessContext[] }): React.JSX.Element {
  const context = useAccessContext();
  return (
    <button
      onClick={() => {
        if (context) contexts.push(context);
      }}
    >
      Приватный экран
    </button>
  );
}
function button(container: HTMLElement, text: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((item) => item.textContent === text);
  if (!found) throw new Error('Expected action: ' + text);
  return found;
}

afterEach(() => vi.unstubAllGlobals());

describe('cabinet cancellation ownership', () => {
  it('starts resource-free and retires original queries and mutation cache before close returns', () => {
    const lifetime = new CabinetLifetime();
    expect(lifetime.getSnapshot().authClient).toBeNull();
    const stop = lifetime.start();
    const generation = lifetime.getSnapshot().generation;
    lifetime.authenticated(generation, session());
    const context = activeContext(lifetime);
    const signals: AbortSignal[] = [];
    const pending = context.queryClient.query({
      queryKey: context.queryKey(['pending']),
      queryFn: ({ signal }) =>
        new Promise<never>((_resolve, reject) => {
          signals.push(signal);
          signal.addEventListener('abort', () => {
            reject(new Error('cancelled'));
          });
        }),
    });
    void pending.catch(() => undefined);
    context.queryClient.setQueryData(context.queryKey(['private']), 'private-A');
    context.queryClient.getMutationCache().build(context.queryClient, { mutationKey: ['private'] });
    lifetime.close(generation);
    expect(lifetime.getSnapshot().context).toBeNull();
    expect(lifetime.getSnapshot().session).toBeNull();
    expect(context.scope.signal.aborted).toBe(true);
    expect(signals[0]?.aborted).toBe(true);
    expect(context.queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(context.queryClient.getMutationCache().getAll()).toHaveLength(0);
    stop();
  });
  it('rejects old setup callbacks and cleanup after actual replacement without reviving resources', () => {
    const lifetime = new CabinetLifetime();
    const firstStop = lifetime.start();
    const first = lifetime.getSnapshot();
    lifetime.authenticated(first.generation, session());
    const old = activeContext(lifetime);
    firstStop();
    const secondStop = lifetime.start();
    const second = lifetime.getSnapshot();
    expect(second.authClient).not.toBe(first.authClient);
    lifetime.authenticated(first.generation, session());
    expect(lifetime.getSnapshot().context).toBeNull();
    expect(lifetime.getSnapshot().session).toBeNull();
    lifetime.authenticated(second.generation, session());
    const current = activeContext(lifetime);
    firstStop();
    lifetime.close(first.generation);
    expect(activeContext(lifetime)).toBe(current);
    expect(old.scope.signal.aborted).toBe(true);
    expect(current.scope.signal.aborted).toBe(false);
    secondStop();
  });
  it('removes protected snapshot when a real resource owner retires the context', () => {
    const lifetime = new CabinetLifetime();
    const stop = lifetime.start();
    lifetime.authenticated(lifetime.getSnapshot().generation, session());
    const context = activeContext(lifetime);
    context.retire();
    expect(lifetime.getSnapshot().context).toBeNull();
    expect(lifetime.getSnapshot().session).toBeNull();
    stop();
  });
  it('replaces the same resource identity with a fresh cache and retains no old principal state', () => {
    const lifetime = new CabinetLifetime();
    const stop = lifetime.start();
    const generation = lifetime.getSnapshot().generation;
    lifetime.authenticated(generation, session());
    const old = activeContext(lifetime);
    old.queryClient.setQueryData(old.queryKey(['same']), 'private-A');
    lifetime.authenticated(generation, session('00000000-0000-4000-8000-000000000005'));
    const current = activeContext(lifetime);
    expect(old.scope.signal.aborted).toBe(true);
    expect(current.scope.identity).not.toBe(old.scope.identity);
    expect(current.queryClient.getQueryCache().getAll()).toHaveLength(0);
    stop();
  });
});

describe('actual cabinet and auth Page composition', () => {
  it('restores through StrictMode, then hides and retires protected scope on real close', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        response(
          requestPath(input).endsWith('/logout')
            ? { state: 'anonymous', revocation: 'confirmed' }
            : session(),
        ),
      ),
    );
    const { container, root, context } = await readyCabinet();
    context.queryClient.setQueryData(context.queryKey(['private']), 'private-A');
    await act(async () => {
      button(container, 'Выйти').click();
      await Promise.resolve();
    });
    expect(container.textContent).not.toContain('Приватный экран');
    expect(context.scope.signal.aborted).toBe(true);
    expect(context.queryClient.getQueryCache().getAll()).toHaveLength(0);
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
  });
});

function response(value: unknown): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(value), {
      headers: { 'content-type': 'application/json' },
    }),
  );
}
function requestPath(input: RequestInfo | URL): string {
  return new URL(input instanceof Request ? input.url : input, window.location.origin).pathname;
}
async function readyCabinet() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const contexts: AccessContext[] = [];
  await act(async () => {
    root.render(
      <StrictMode>
        <CabinetSession navigation={null}>
          <ProtectedProbe contexts={contexts} />
        </CabinetSession>
      </StrictMode>,
    );
    await Promise.resolve();
  });
  await vi.waitFor(async () => {
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Приватный экран');
  });
  await act(async () => {
    button(container, 'Приватный экран').click();
    await Promise.resolve();
  });
  const context = contexts[0];
  if (!context) throw new Error('Missing actual context.');
  return { container, root, context };
}

describe('actual authentication failures', () => {
  it('retires on protected QueryClient401 and resets actual Page principal before revalidation', async () => {
    let denied = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => response(denied ? { state: 'anonymous' } : session())),
    );
    const { container, root, context } = await readyCabinet();
    context.queryClient.setQueryData(context.queryKey(['private']), 'private-A');
    context.queryClient.getMutationCache().build(context.queryClient, { mutationKey: ['private'] });
    denied = true;
    await act(async () => {
      await context.queryClient
        .query({
          queryKey: context.queryKey(['denied']),
          queryFn: () => Promise.reject(new HttpFailure('http', 401, 'SESSION_UNAVAILABLE')),
        })
        .catch(() => undefined);
    });
    expect(context.scope.signal.aborted).toBe(true);
    expect(context.queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(context.queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(container.textContent).not.toContain('Приватный экран');
    expect(container.textContent).not.toContain(session().principal.tenantId);
    expect(
      [...container.querySelectorAll('button')].some((item) => item.textContent === 'Выйти'),
    ).toBe(false);
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
  });
  it('ignores a genuine delayed401 mutation from the retired original context', async () => {
    const lifetime = new CabinetLifetime();
    const stop = lifetime.start();
    const generation = lifetime.getSnapshot().generation;
    lifetime.authenticated(generation, session());
    const old = activeContext(lifetime);
    const deferred = Promise.withResolvers<undefined>();
    const mutation = old.queryClient.getMutationCache().build(old.queryClient, {
      mutationFn: () => deferred.promise,
      retry: false,
    });
    const pending = mutation.execute(undefined).catch(() => undefined);
    await Promise.resolve();
    lifetime.authenticated(generation, session('00000000-0000-4000-8000-000000000005'));
    const current = activeContext(lifetime);
    deferred.reject(new HttpFailure('http', 401, 'SESSION_UNAVAILABLE'));
    await pending;
    expect(activeContext(lifetime)).toBe(current);
    expect(current.scope.signal.aborted).toBe(false);
    expect(lifetime.getSnapshot().generation).toBe(generation);
    stop();
  });
  it('keeps current authentication for ordinary resource403 and404 failures', async () => {
    const lifetime = new CabinetLifetime();
    const stop = lifetime.start();
    const generation = lifetime.getSnapshot().generation;
    lifetime.authenticated(generation, session());
    const context = activeContext(lifetime);
    for (const status of [403, 404]) {
      await context.queryClient
        .query({
          queryKey: context.queryKey(['resource', status]),
          queryFn: () => Promise.reject(new HttpFailure('http', status)),
        })
        .catch(() => undefined);
    }
    expect(activeContext(lifetime)).toBe(context);
    expect(context.scope.signal.aborted).toBe(false);
    stop();
  });
});

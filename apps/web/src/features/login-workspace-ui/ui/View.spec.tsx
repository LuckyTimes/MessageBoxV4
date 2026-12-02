import { act, StrictMode, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { AuthenticatedLocalSession, LoginWorkspaceCallbacks } from '../model/auth-transition';
import { useLoginWorkspace } from '../model/use-state';
import { View } from './View';

const input = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  email: 'user@example.invalid',
  password: 'synthetic-password-only',
};
const signedIn: AuthenticatedLocalSession = {
  state: 'authenticated',
  csrfToken: 's'.repeat(43),
  expiresAt: '2027-01-01T00:00:00Z',
  principal: {
    tenantId: input.tenantId,
    userId: '22222222-2222-4222-8222-222222222222',
    membershipId: '33333333-3333-4333-8333-333333333333',
    sessionId: '44444444-4444-4444-8444-444444444444',
    authKind: 'local_cookie',
    purpose: 'cabinet',
    role: 'manager',
    hasOwnerGrant: false,
    membershipRevision: '1',
    credentialRevision: '1',
    authRevision: '1',
  },
};
afterEach(() => {
  vi.unstubAllGlobals();
});

type HookModel = ReturnType<typeof useLoginWorkspace>;
interface HarnessOptions {
  readonly strict?: boolean;
  readonly callbacks?: LoginWorkspaceCallbacks;
  readonly capture?: (model: HookModel) => void;
}
function Harness({
  callbacks,
  capture,
}: {
  callbacks: LoginWorkspaceCallbacks;
  capture?: (model: HookModel) => void;
}): React.JSX.Element {
  const model = useLoginWorkspace(callbacks);
  useLayoutEffect(() => {
    capture?.(model);
  }, [capture, model]);
  return <View {...model} />;
}
function formIn(container: HTMLElement): HTMLFormElement {
  const element = container.querySelector('form');
  if (!(element instanceof HTMLFormElement)) throw new Error('Expected login form');
  return element;
}
function setField(form: HTMLFormElement, name: string, value: string): void {
  const element = form.elements.namedItem(name);
  if (!(element instanceof HTMLInputElement)) throw new Error('Expected field');
  element.value = value;
}
async function mountHarness(options: HarnessOptions = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement('div');
  const root = createRoot(container);
  const callbacks = options.callbacks ?? { onAuthenticated: vi.fn(), onClose: vi.fn() };
  const content = (
    <QueryClientProvider client={queryClient}>
      <Harness callbacks={callbacks} capture={options.capture} />
    </QueryClientProvider>
  );
  await act(async () => {
    root.render(options.strict ? <StrictMode>{content}</StrictMode> : content);
    await Promise.resolve();
  });
  return {
    container,
    queryClient,
    callbacks,
    close: async () => {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      queryClient.clear();
    },
  };
}
it('uses real hooks and one POST for repeated Enter while preserving honest organization labels', async () => {
  const pending = Promise.withResolvers<Response>();
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response('{"state":"anonymous"}', { headers: { 'Content-Type': 'application/json' } }),
    )
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ state: 'anonymous', csrfToken: 'b'.repeat(43) }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    .mockReturnValueOnce(pending.promise);
  vi.stubGlobal('fetch', fetchMock);
  const ui = await mountHarness();
  const { container } = ui;
  try {
    await vi.waitFor(() => {
      expect(container.querySelector('form')).not.toBeNull();
    });
    const form = formIn(container);
    setField(form, 'tenantId', input.tenantId);
    setField(form, 'email', input.email);
    setField(form, 'password', input.password);
    expect(container.textContent).toContain('ID организации');
    expect(container.textContent).not.toContain(input.password);
    await act(async () => {
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    expect(fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST')).toHaveLength(1);
    expect(container.textContent).not.toContain(input.password);
    await act(async () => {
      pending.resolve(
        new Response(JSON.stringify(signedIn), { headers: { 'Content-Type': 'application/json' } }),
      );
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain(input.tenantId);
    });
  } finally {
    await ui.close();
  }
});

function json(value: unknown): Response {
  return new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
}
function authFetch(pending?: Promise<Response>) {
  return vi.fn<typeof fetch>().mockImplementation((target) => {
    const path = authPath(target);
    switch (path) {
      case '/api/v1/auth/session':
        return Promise.resolve(json({ state: 'anonymous' }));
      case '/api/v1/auth/bootstrap':
        return Promise.resolve(json({ state: 'anonymous', csrfToken: 'b'.repeat(43) }));
      case '/api/v1/auth/login':
        return pending ?? Promise.resolve(json(signedIn));
      case '/api/v1/auth/logout':
        return Promise.resolve(json({ state: 'anonymous', revocation: 'confirmed' }));
      default:
        return Promise.reject(new Error('Unexpected auth request'));
    }
  });
}
function authPath(target: RequestInfo | URL): string {
  return new URL(target instanceof Request ? target.url : target).pathname;
}
function expectOriginalLoginInput(fetchMock: ReturnType<typeof authFetch>): void {
  const loginCall = fetchMock.mock.calls.find((call) => authPath(call[0]) === '/api/v1/auth/login');
  const body = loginCall?.[1]?.body;
  if (typeof body !== 'string') throw new Error('Expected original JSON login body.');
  expect(JSON.parse(body)).toEqual(input);
}
async function submitForm(container: HTMLElement): Promise<void> {
  const form = formIn(container);
  setField(form, 'tenantId', input.tenantId);
  setField(form, 'email', input.email);
  setField(form, 'password', input.password);
  await act(async () => {
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
}
it('survives real StrictMode effect replay and restores before one login POST', async () => {
  const fetchMock = authFetch();
  vi.stubGlobal('fetch', fetchMock);
  const ui = await mountHarness({ strict: true });
  try {
    await vi.waitFor(() => {
      expect(ui.container.querySelector('form')).not.toBeNull();
    });
    expect(ui.callbacks.onClose).toHaveBeenCalled();
    await submitForm(ui.container);
    await vi.waitFor(() => {
      expect(ui.container.textContent).toContain(input.tenantId);
    });
    expect(fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST')).toHaveLength(1);
    expect(ui.callbacks.onAuthenticated).toHaveBeenCalledTimes(1);
  } finally {
    await ui.close();
  }
});
function expectNoPasswordInAuthCache(queryClient: QueryClient): void {
  expect(
    JSON.stringify(
      queryClient
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state.variables),
    ),
  ).not.toContain(input.password);
  expect(
    JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    ),
  ).not.toContain(input.password);
}
it('captures public hook input before scheduling and retains no password mutation variables', async () => {
  const pending = Promise.withResolvers<Response>();
  const captured = Promise.withResolvers<HookModel>();
  const fetchMock = authFetch(pending.promise);
  vi.stubGlobal('fetch', fetchMock);
  const ui = await mountHarness({ capture: captured.resolve });
  try {
    await vi.waitFor(() => {
      expect(ui.container.querySelector('form')).not.toBeNull();
    });
    const model = await captured.promise;
    const mutable = { ...input };
    await act(async () => {
      model.onLogin(mutable);
      mutable.password = 'changed-after-call';
      mutable.tenantId = '55555555-5555-4555-8555-555555555555';
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST')).toHaveLength(1);
    });
    expectOriginalLoginInput(fetchMock);
    const retained = ui.queryClient.getMutationCache().getAll();
    expect(retained).toHaveLength(1);
    expect(retained[0]?.state.variables).toEqual({});
    expect(JSON.stringify(retained.map((mutation) => mutation.state.variables))).not.toContain(
      input.password,
    );
    await act(async () => {
      model.onClose();
      await Promise.resolve();
    });
    expect(retained[0]?.state.variables).toEqual({});
    await act(async () => {
      pending.resolve(json(signedIn));
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(ui.container.textContent).toContain('Выход подтверждён сервером');
    });
    expect(retained[0]?.state.variables).toEqual({});
    expectNoPasswordInAuthCache(ui.queryClient);
    expect(ui.callbacks.onAuthenticated).not.toHaveBeenCalled();
  } finally {
    await ui.close();
  }
});

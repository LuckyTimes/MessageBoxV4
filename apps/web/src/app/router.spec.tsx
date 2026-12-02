import { MessageBoxCreateMembershipRequest, MessageBoxLocalSessionResponse } from '@app/contracts';
import type {
  MessageBoxLocalSessionResponse as SessionResponse,
  MessageBoxProviderAccountCatalogResponse,
} from '@app/contracts';
import { CabinetLifetime } from './cabinet-lifetime';
type TenantSession = Extract<SessionResponse, { state: 'authenticated' }>;
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { MessageBoxRouter, parseRoute, serializeRoute } from './router';

describe('legacy URL state', () => {
  it('round trips selected subject and filters', () => {
    const parsed = parseRoute('/messages/subject_1', '?filter=mine&channel=telegram-1');
    expect(parsed.invalid).toBe(false);
    expect(serializeRoute(parsed.route)).toBe('/messages/subject_1?filter=mine&channel=telegram-1');
  });
  it('retains an account and removes incompatible filters', () => {
    expect(parseRoute('/accounts/account_1', '?filter=mine').canonical).toBe('/accounts/account_1');
  });
  it('normalizes root and trailing slash', () => {
    expect(parseRoute('/', '').canonical).toBe('/messages');
    expect(parseRoute('/contacts/', '').canonical).toBe('/contacts');
  });
  it('rejects malformed selectors and unknown filters', () => {
    const parsed = parseRoute('/messages/%ZZ', '?filter=unknown');
    expect(parsed.invalid).toBe(true);
    expect(parsed.canonical).toBe('/messages');
  });
  it('rejects unknown paths without granting access', () => {
    expect(parseRoute('/unknown', '').invalid).toBe(true);
    expect(parseRoute('/employees/secret', '').canonical).toBe('/employees');
  });
});

describe('mounted navigation', () => {
  it('canonicalizes current invalid addresses and normal links push history', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ state: 'anonymous' }), {
            headers: { 'content-type': 'application/json' },
          }),
        ),
      ),
    );
    window.history.replaceState(null, '', '/bad');
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => {
      await Promise.resolve();
      root.render(
        <BrowserRouter>
          <MessageBoxRouter />
        </BrowserRouter>,
      );
    });
    expect(window.location.pathname).toBe('/messages');
    expect(container.textContent).toContain('Некорректный адрес исправлен.');
    const link = container.querySelector('a[href="/contacts"]');
    expect(link).not.toBeNull();
    await act(async () => {
      await Promise.resolve();
      link?.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    });
    expect(window.location.pathname).toBe('/contacts');
    expect(container.textContent).not.toContain('Некорректный адрес исправлен.');
    await act(async () => {
      await Promise.resolve();
      root.unmount();
    });
    vi.unstubAllGlobals();
  });
});

describe('untrusted return locations', () => {
  it('retains only internal canonical intent without an external return target', () => {
    const parsed = parseRoute('/messages/subject_1', '?filter=mine&return=https://other.test');
    expect(parsed.canonical).toBe('/messages/subject_1?filter=mine');
    expect(parseRoute('//other.test/private', '').canonical).toBe('/messages');
    expect(parseRoute('/accounts/%2Fforeign', '').invalid).toBe(true);
  });
});

interface RouteState {
  role: 'tenant_admin' | 'manager';
  saved: boolean;
  revoked: boolean;
  writes: RequestInit[];
}
function routeSession(role: RouteState['role'] = 'tenant_admin'): TenantSession {
  const value = MessageBoxLocalSessionResponse.parse({
    state: 'authenticated',
    csrfToken: 'r'.repeat(43),
    expiresAt: '2030-01-01T00:00:00Z',
    principal: {
      tenantId: '10000000-0000-4000-8000-000000000001',
      userId: '10000000-0000-4000-8000-000000000002',
      membershipId: '10000000-0000-4000-8000-000000000003',
      sessionId: '10000000-0000-4000-8000-000000000004',
      authKind: 'local_cookie',
      purpose: 'cabinet',
      role,
      hasOwnerGrant: role === 'tenant_admin',
      membershipRevision: '1',
      credentialRevision: '1',
      authRevision: '1',
    },
  });
  if (value.state !== 'authenticated') throw new Error('Expected route fixture session');
  return value;
}
function routeJson(value: unknown, status = 200): Response {
  const headers = { 'Content-Type': 'application/json' };
  return new Response(JSON.stringify(value), { status, headers });
}
function routeMember() {
  return {
    id: '10000000-0000-4000-8000-000000000005',
    email: 'route@example.invalid',
    name: 'Создан маршрут',
    role: 'manager',
    enabled: true,
    hasOwnerGrant: false,
    configVersion: '1',
  };
}
function routeUrl(input: RequestInfo | URL): URL {
  return new URL(input instanceof Request ? input.url : input);
}
function routeFetch(state: RouteState) {
  return vi.fn<typeof fetch>().mockImplementation((target, init) => {
    const path = routeUrl(target).pathname;
    if (path === '/api/v1/auth/session')
      return Promise.resolve(
        routeJson(state.revoked ? { state: 'anonymous' } : routeSession(state.role)),
      );
    if (path === '/api/v1/tenant-admin/events')
      return Promise.resolve(routeJson({ items: [], nextCursor: null }));
    if (path === '/api/v1/provider-accounts')
      return Promise.resolve(
        routeJson({ accounts: [] } satisfies MessageBoxProviderAccountCatalogResponse),
      );
    if (path === '/api/v1/memberships' && init?.method === 'POST') {
      state.writes.push(init);
      state.saved = true;
      return Promise.resolve(routeJson(routeMember(), 201));
    }
    if (path === '/api/v1/tenant-admin/overview') {
      const owner = {
        ...routeMember(),
        id: routeSession().principal.userId,
        name: 'Владелец маршрута',
        role: 'tenant_admin',
        hasOwnerGrant: true,
      };
      const entries = state.saved ? [owner, routeMember()] : [owner];
      return Promise.resolve(
        routeJson({
          items: entries.map((member) => ({
            ...member,
            groupIds: [],
            policy: { mode: 'inherit' },
            accessConfigVersion: 1,
            accessRevision: 1,
          })),
          groups: [],
          nextAfterUserId: null,
        }),
      );
    }
    return Promise.reject(new Error('Unexpected route fixture request'));
  });
}
async function mountEmployeeRoute(state: RouteState) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const mock = routeFetch(state);
  vi.stubGlobal('fetch', mock);
  window.history.replaceState(null, '', '/employees?tenantId=foreign');
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <BrowserRouter>
        <MessageBoxRouter />
      </BrowserRouter>,
    );
    await Promise.resolve();
  });
  return {
    container,
    mock,
    dispose: async () => {
      await act(async () => {
        root.unmount();
        await Promise.resolve();
      });
      vi.unstubAllGlobals();
    },
  };
}
function fillEmployeeForm(container: HTMLElement): HTMLFormElement {
  const form = container.querySelector('form[aria-label="Создать сотрудника"]');
  if (!(form instanceof HTMLFormElement)) throw new Error('Missing actual employee form');
  for (const [name, value] of [
    ['email', 'route@example.invalid'],
    ['name', 'Новый сотрудник'],
    ['password', 'synthetic-route-password'],
  ] as const) {
    const field = form.elements.namedItem(name);
    if (!(field instanceof HTMLInputElement)) throw new Error('Missing actual field');
    field.value = value;
  }
  return form;
}
it('MB4-069 binds validated session CSRF through real employees Page and posts its form', async () => {
  const state: RouteState = { role: 'tenant_admin', saved: false, revoked: false, writes: [] };
  const ui = await mountEmployeeRoute(state);
  try {
    await vi.waitFor(() => {
      expect(ui.container.textContent).toContain('Владелец маршрута');
      expect(
        ui.container.querySelector('form[aria-label="Создать сотрудника"] button[type="submit"]'),
      ).toHaveProperty('disabled', false);
    });
    expect(window.location.pathname + window.location.search).toBe('/employees');
    const form = fillEmployeeForm(ui.container);
    await act(async () => {
      form.requestSubmit();
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(ui.container.textContent).toContain('Сервер подтвердил изменение.');
      expect(ui.container.textContent).toContain('Создан маршрут');
    });
    expect(state.writes).toHaveLength(1);
    const request = state.writes[0];
    const headers = new Headers(request?.headers);
    expect(request?.credentials).toBe('same-origin');
    expect(headers.get('X-CSRF-Token') === routeSession().csrfToken).toBe(true);
    expect(headers.get('Content-Type')).toBe('application/json');
    if (typeof request?.body !== 'string') throw new Error('Expected JSON membership request');
    const { password, ...body } = MessageBoxCreateMembershipRequest.parse(JSON.parse(request.body));
    expect(password === 'synthetic-route-password').toBe(true);
    expect(body).toEqual({
      email: 'route@example.invalid',
      name: 'Новый сотрудник',
      role: 'manager',
      groupIds: [],
      policy: { mode: 'inherit' },
    });
    expect(form.elements.namedItem('password')).toHaveProperty('value', '');
    expect(ui.container.textContent).not.toContain(password);
    expect(ui.mock.mock.calls.every((call) => !routeUrl(call[0]).href.includes('foreign'))).toBe(
      true,
    );
  } finally {
    await ui.dispose();
  }
});
it('MB4-069 denies actual manager employees deep link without admin requests', async () => {
  const ui = await mountEmployeeRoute({
    role: 'manager',
    saved: false,
    revoked: false,
    writes: [],
  });
  try {
    await vi.waitFor(() => {
      expect(ui.container.textContent).toContain('недоступно для этой сессии');
    });
    expect(ui.mock.mock.calls.map(([url]) => routeUrl(url).pathname)).toEqual([
      '/api/v1/auth/session',
    ]);
    expect(ui.container.querySelector('form[aria-label="Создать сотрудника"]')).toBeNull();
  } finally {
    await ui.dispose();
  }
});
it.each(['close', 'retire', 'stop'] as const)(
  'MB4-069 clears frozen validated snapshot on %s',
  (action) => {
    const lifetime = new CabinetLifetime();
    const stop = lifetime.start();
    const generation = lifetime.getSnapshot().generation;
    const original = routeSession();
    lifetime.authenticated(generation, original);
    const accepted = lifetime.getSnapshot();
    expect(accepted.session).not.toBe(original);
    expect(accepted.session?.csrfToken).toBe(original.csrfToken);
    expect(Object.isFrozen(accepted.session)).toBe(true);
    expect(Object.isFrozen(accepted.session?.principal)).toBe(true);
    if (action === 'close') lifetime.close(generation);
    else if (action === 'retire') accepted.context?.retire();
    else stop();
    expect(lifetime.getSnapshot().session).toBeNull();
    expect(accepted.context?.scope.signal.aborted).toBe(true);
    stop();
  },
);

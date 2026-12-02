import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, vi } from 'vitest';
import type { Mock } from 'vitest';
import {
  MessageBoxLocalSessionResponse,
  MessageBoxTenantAdminOverviewResponse,
  MessageBoxMembershipResponse,
} from '@app/contracts';
import { View } from './View';
import type { AdminOverview, TenantAdminProps } from '../model/types';

const tenant = '11111111-1111-4111-8111-111111111111';
const actor = '55555555-5555-4555-8555-555555555555';
const user = '22222222-2222-4222-8222-222222222222';
export const groupId = '33333333-3333-4333-8333-333333333333';
const second = '44444444-4444-4444-8444-444444444444';
export const password = 'synthetic-only-password';
type Session = TenantAdminProps['session'];
type Route = (url: URL, init?: RequestInit) => Response | Promise<Response>;
const disposals: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const dispose of disposals.splice(0)) await dispose();
  vi.unstubAllGlobals();
});
export function session(
  role: Session['principal']['role'] = 'tenant_admin',
  owner = true,
): Session {
  const parsed = MessageBoxLocalSessionResponse.parse({
    state: 'authenticated',
    csrfToken: 's'.repeat(43),
    expiresAt: '2027-01-01T00:00:00Z',
    principal: {
      tenantId: tenant,
      userId: actor,
      membershipId: second,
      sessionId: groupId,
      authKind: 'local_cookie',
      purpose: 'cabinet',
      role,
      hasOwnerGrant: owner,
      membershipRevision: '1',
      credentialRevision: '1',
      authRevision: '1',
    },
  });
  if (parsed.state !== 'authenticated') throw new Error('Expected fixture authentication');
  return parsed;
}
export function overview(name = 'Сотрудник A', owner = false): AdminOverview {
  return MessageBoxTenantAdminOverviewResponse.parse({
    items: [
      {
        id: user,
        email: 'synthetic@example.invalid',
        name,
        role: owner ? 'tenant_admin' : 'manager',
        enabled: true,
        hasOwnerGrant: owner,
        configVersion: '9007199254740993',
        groupIds: [groupId],
        policy: { mode: 'selected', accountIds: [] },
        accessConfigVersion: 7,
        accessRevision: 11,
      },
    ],
    nextAfterUserId: null,
    groups: [{ id: groupId, name: 'Группа A', configVersion: 3 }],
  });
}
export function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
export function memberResponse(name = 'Сотрудник A'): Response {
  return json(
    MessageBoxMembershipResponse.parse({
      id: user,
      email: 'synthetic@example.invalid',
      name,
      role: 'manager',
      enabled: true,
      hasOwnerGrant: false,
      configVersion: '9007199254740994',
    }),
  );
}
export function error(code: string, status: number): Response {
  return json({ error: { code, message: 'Safe fixture error', correlationId: second } }, status);
}
interface AdminFixture {
  readonly container: HTMLDivElement;
  readonly client: QueryClient;
  readonly controller: AbortController;
  readonly fetchMock: Mock<typeof fetch>;
  readonly render: (props: TenantAdminProps) => Promise<void>;
}
export async function mount(
  route: Route,
  signedIn = session(),
  strict = false,
  catalog: Route = () => json({ accounts: [] }),
): Promise<AdminFixture> {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const fetchMock = mockFetch(route, catalog);
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const controller = new AbortController();
  const scope = {
    identity: tenant + ':' + signedIn.principal.sessionId,
    signal: controller.signal,
  };
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const render = async (props: TenantAdminProps) => {
    await act(async () => {
      const content = (
        <QueryClientProvider client={client}>
          <View {...props} />
        </QueryClientProvider>
      );
      root.render(strict ? <StrictMode>{content}</StrictMode> : content);
      await Promise.resolve();
    });
  };
  await render({ session: signedIn, scope });
  disposals.push(async () => {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    client.clear();
    container.remove();
  });
  return { container, client, controller, fetchMock, render };
}
export function form(container: HTMLElement, label: string): HTMLFormElement {
  const found = container.querySelector('form[aria-label="' + label + '"]');
  if (!(found instanceof HTMLFormElement)) throw new Error('Missing fixture form');
  return found;
}
export function fill(target: HTMLFormElement, name: string, value: string): void {
  const input = target.elements.namedItem(name);
  if (!(input instanceof HTMLInputElement) && !(input instanceof HTMLSelectElement))
    throw new Error('Missing fixture input');
  input.value = value;
}
export async function submit(target: HTMLFormElement): Promise<void> {
  await act(async () => {
    target.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
}
export async function click(container: HTMLElement, text: string): Promise<void> {
  const button = [...container.querySelectorAll('button')].find(
    (entry) => entry.textContent === text,
  );
  if (!button) throw new Error('Missing fixture button');
  await act(async () => {
    button.click();
    await Promise.resolve();
  });
}
export async function waitText(container: HTMLElement, text: string): Promise<void> {
  await vi.waitFor(() => {
    expect(container.textContent).toContain(text);
  });
}
export function fillCreate(target: HTMLFormElement): void {
  fill(target, 'email', 'new@example.invalid');
  fill(target, 'name', 'Новый сотрудник');
  fill(target, 'password', password);
  fill(target, 'policy', 'selected');
}

function mockFetch(route: Route, catalog: Route) {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation((target, init) => {
    const url = new URL(target instanceof Request ? target.url : target);
    return Promise.resolve(
      url.pathname.endsWith('/events')
        ? json({ items: [], nextCursor: null })
        : url.pathname.endsWith('/provider-accounts')
          ? catalog(url, init)
          : route(url, init),
    );
  });
  return fetchMock;
}

import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, vi } from 'vitest';
import { PlatformView } from './PlatformView';
import type { Mock } from 'vitest';
export const platformId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const tenantId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const privatePassword = 'synthetic-platform-password';
export const platformSession = {
  state: 'authenticated',
  csrfToken: 'p'.repeat(43),
  expiresAt: '2027-01-01T00:00:00Z',
  principal: {
    principalId: platformId,
    sessionId: platformId,
    authKind: 'platform_cookie',
    purpose: 'platform',
  },
};
export const provisioned = {
  operationId: platformId,
  tenantId,
  ownerId: platformId,
  state: 'active',
};
export const workspace = {
  id: tenantId,
  displayName: 'Кабинет A',
  state: 'active',
  lifecycleRevision: 7,
  createdAt: '2026-11-13T00:00:00Z',
  updatedAt: '2026-11-13T00:00:00Z',
};
export function response(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
export function denied(status: number): Response {
  return response(
    { error: { code: 'ACCESS_DENIED', message: 'Denied', correlationId: platformId } },
    status,
  );
}
const disposals: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const dispose of disposals.splice(0)) await dispose();
  vi.unstubAllGlobals();
});
export async function mountPlatform(
  route: (url: URL, init?: RequestInit) => Response | Promise<Response>,
  strict = false,
): Promise<{
  container: HTMLDivElement;
  client: QueryClient;
  fetchMock: Mock<typeof fetch>;
  unmount: () => Promise<void>;
}> {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockImplementation((target, init) =>
      Promise.resolve(route(new URL(target instanceof Request ? target.url : target), init)),
    );
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    const content = (
      <QueryClientProvider client={client}>
        <PlatformView />
      </QueryClientProvider>
    );
    root.render(strict ? <StrictMode>{content}</StrictMode> : content);
  });
  let mounted = true;
  const unmount = async () => {
    if (!mounted) return;
    mounted = false;
    await act(async () => {
      await Promise.resolve();
      root.unmount();
    });
    container.remove();
  };
  disposals.push(async () => {
    await unmount();
    client.clear();
  });
  return { container, client, fetchMock, unmount };
}
export async function waitForText(container: HTMLElement, text: string): Promise<void> {
  await vi.waitFor(() => {
    expect(container.textContent).toContain(text);
  });
}
export async function press(container: HTMLElement, text: string): Promise<void> {
  const button = [...container.querySelectorAll('button')].find(
    (item) => item.textContent === text,
  );
  if (!button) throw new Error('Missing button: ' + text);
  await act(async () => {
    await Promise.resolve();
    button.click();
  });
}
export function getForm(container: HTMLElement, legend: string): HTMLFormElement {
  const form = [...container.querySelectorAll('form')].find(
    (item) => item.querySelector('legend')?.textContent === legend,
  );
  if (!form) throw new Error('Missing form: ' + legend);
  return form;
}
export function value(form: HTMLFormElement, name: string, value: string): void {
  const input = form.elements.namedItem(name);
  if (!(input instanceof HTMLInputElement)) throw new Error('Missing input');
  input.value = value;
}
export async function send(form: HTMLFormElement): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
  });
}
export async function createWorkspace(container: HTMLElement): Promise<void> {
  const form = getForm(container, 'Создать клиентский кабинет');
  value(form, 'workspaceName', 'Кабинет A');
  value(form, 'ownerEmail', 'owner@example.invalid');
  value(form, 'ownerName', 'Владелец A');
  value(form, 'password', privatePassword);
  await send(form);
}
export function body(init?: RequestInit): unknown {
  if (typeof init?.body !== 'string') throw new Error('Missing body');
  const value: unknown = JSON.parse(init.body);
  return value;
}
export function cacheValues(client: QueryClient): string {
  return JSON.stringify({
    queries: client
      .getQueryCache()
      .getAll()
      .map((item) => item.state),
    mutations: client
      .getMutationCache()
      .getAll()
      .map((item) => item.state),
  });
}

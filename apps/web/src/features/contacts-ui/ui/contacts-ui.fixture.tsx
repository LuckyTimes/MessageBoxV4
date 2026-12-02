import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, vi } from 'vitest';
import { View as ContactsView } from './View';
import type { ContactsAccess } from '../api/requests';
import { contactWire, listWire } from './contacts-ui-wire.fixture';

export interface ContactRequest {
  readonly method: string;
  readonly url: URL;
  readonly body: string | undefined;
  readonly headers: Headers;
}
export type ContactRoute = (request: ContactRequest) => Response | Promise<Response>;

export {
  contactId,
  contactWire,
  listWire,
  contactRange,
  detailsWire,
  jsonResponse,
  errorResponse,
} from './contacts-ui-wire.fixture';

export type DeferredContactResponse = Readonly<{
  promise: Promise<Response>;
  resolve: (response: Response) => void;
}>;

export function deferredResponse(): DeferredContactResponse {
  let complete: ((response: Response) => void) | undefined;
  const promise = new Promise<Response>((resolve) => {
    complete = resolve;
  });
  return {
    promise,
    resolve(response: Response): void {
      if (!complete) throw new Error('Deferred response is not initialized');
      complete(response);
    },
  };
}

export type ContactSearchReentry = Readonly<{
  oldA: DeferredContactResponse;
  currentB: DeferredContactResponse;
  currentA: DeferredContactResponse;
  route: ContactRoute;
}>;

export function contactSearchReentry(): ContactSearchReentry {
  const oldA = deferredResponse();
  const currentB = deferredResponse();
  const currentA = deferredResponse();
  let aRequests = 0;
  const route: ContactRoute = ({ url }) => {
    const query = url.searchParams.get('q');
    if (query === ' A ') {
      aRequests += 1;
      return aRequests === 1 ? oldA.promise : currentA.promise;
    }
    if (query === 'B') return currentB.promise;
    return listWire([contactWire(1, 'Начальный')]);
  };
  return { oldA, currentB, currentA, route };
}

export async function flushContacts(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function installDialogFixture(): () => void {
  const prototype = HTMLDialogElement.prototype;
  const show = Object.getOwnPropertyDescriptor(prototype, 'showModal');
  const close = Object.getOwnPropertyDescriptor(prototype, 'close');
  Object.defineProperty(prototype, 'showModal', {
    configurable: true,
    value: function showModal(this: HTMLDialogElement): void {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(prototype, 'close', {
    configurable: true,
    value: function closeDialog(this: HTMLDialogElement): void {
      this.removeAttribute('open');
    },
  });
  return () => {
    if (show) Object.defineProperty(prototype, 'showModal', show);
    else Reflect.deleteProperty(prototype, 'showModal');
    if (close) Object.defineProperty(prototype, 'close', close);
    else Reflect.deleteProperty(prototype, 'close');
  };
}

interface FixtureParts {
  container: HTMLDivElement;
  root: Root;
  controller: AbortController;
  client: QueryClient;
  access: ContactsAccess;
  requests: ContactRequest[];
  lost: () => void;
  restoreDialog: () => void;
  lifecycle: { mounted: boolean };
}

function createFixtureParts(): FixtureParts {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const restoreDialog = installDialogFixture();
  const controller = new AbortController();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const requests: ContactRequest[] = [];
  const lost = vi.fn(() => {
    controller.abort();
    client.clear();
  });
  const access: ContactsAccess = {
    scope: { identity: 'synthetic-A-user-session-revision', signal: controller.signal },
    credentials: { mode: 'local', csrf: 'synthetic-csrf' },
    onAccessLost: lost,
  };
  return {
    container,
    root,
    controller,
    client,
    access,
    requests,
    lost,
    restoreDialog,
    lifecycle: { mounted: true },
  };
}

function installContactRoute(parts: FixtureParts, route: ContactRoute): void {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockImplementation((input, init) => {
      const request = {
        method: init?.method ?? 'GET',
        url: new URL(
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
        ),
        body: typeof init?.body === 'string' ? init.body : undefined,
        headers: new Headers(init?.headers),
      };
      parts.requests.push(request);
      return Promise.resolve().then(() => route(request));
    }),
  );
}

export async function mountContacts(route: ContactRoute): Promise<ContactsFixture> {
  const parts = createFixtureParts();
  const fixture = contactsFixture(parts);
  installContactRoute(parts, route);
  try {
    act(() => {
      parts.root.render(
        <StrictMode>
          <QueryClientProvider client={parts.client}>
            <ContactsView access={parts.access} />
          </QueryClientProvider>
        </StrictMode>,
      );
    });
    await flushContacts();
    return fixture;
  } catch (error) {
    await fixture.dispose();
    throw error;
  }
}
export type ContactsFixture = Readonly<{
  container: HTMLDivElement;
  controller: AbortController;
  client: QueryClient;
  requests: readonly ContactRequest[];
  lost: () => void;
  unmount: () => Promise<void>;
  dispose: () => Promise<void>;
  waitText: (text: string) => Promise<void>;
}>;

function contactsFixture(parts: FixtureParts): ContactsFixture {
  async function unmount(): Promise<void> {
    if (!parts.lifecycle.mounted) return;
    parts.lifecycle.mounted = false;
    act(() => {
      parts.root.unmount();
    });
    await flushContacts();
  }
  return {
    ...parts,
    unmount,
    async dispose(): Promise<void> {
      await unmount();
      parts.client.clear();
      parts.container.remove();
      parts.restoreDialog();
      vi.unstubAllGlobals();
    },
    async waitText(text: string): Promise<void> {
      await vi.waitFor(async () => {
        await flushContacts();
        expect(parts.container.textContent).toContain(text);
      });
    },
  };
}

export function contactButton(fixture: ContactsFixture, label: string): HTMLButtonElement {
  const buttons = [...fixture.container.querySelectorAll('button')];
  const button = buttons.find((value) => value.textContent.trim() === label);
  if (!button) throw new Error('Button missing: ' + label);
  return button;
}

export async function clickContact(fixture: ContactsFixture, label: string): Promise<void> {
  act(() => {
    contactButton(fixture, label).click();
  });
  await flushContacts();
}

export async function closeContactDialog(fixture: ContactsFixture): Promise<void> {
  const close = fixture.container.querySelector<HTMLButtonElement>('dialog[open] button');
  if (!close) throw new Error('Open dialog close button missing');
  act(() => {
    close.click();
  });
  await flushContacts();
}

export async function fillContactField(
  fixture: ContactsFixture,
  label: string,
  value: string,
): Promise<void> {
  const fieldLabel = [...fixture.container.querySelectorAll('label')].find(
    (entry) => entry.textContent === label,
  );
  const field = document.getElementById(fieldLabel?.htmlFor ?? '');
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
    throw new Error('Contact input missing: ' + label);
  }
  const prototype =
    field instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.bind(field);
  if (!setter) throw new Error('Native field value setter missing');
  act(() => {
    setter(value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flushContacts();
}

export async function submitContact(fixture: ContactsFixture, repeats = 1): Promise<void> {
  const form = fixture.container.querySelector('dialog[open] form');
  if (!form) throw new Error('Contact creation form missing');
  act(() => {
    for (let index = 0; index < repeats; index += 1) {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }
  });
  await flushContacts();
}

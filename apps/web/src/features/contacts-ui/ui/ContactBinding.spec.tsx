import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ContactBinding } from './ContactBinding';
import type { BindingInvalidation } from '../model/use-contact-binding';
import {
  contactId,
  contactWire,
  detailsWire,
  errorResponse,
  jsonResponse,
  listWire,
} from './contacts-ui-wire.fixture';
import { deferredResponse } from './contacts-ui.fixture';

const accountId = contactId(91);
const conversationId = contactId(92);
const sourceId = contactId(93);
const targetId = contactId(94);
const state = {
  subject_id: sourceId,
  subject_version: 7,
  assignment_version: 13,
  dialog_generation: 23,
  current_group_id: null,
  claim_group_ids: [],
  responsibility: { state: 'none' } as const,
};

function bound(subjectId = targetId): Response {
  return jsonResponse(
    JSON.stringify({
      status: 'bound',
      outcome: {
        conversation_id: conversationId,
        target_subject_id: subjectId,
        target_version: 2,
      },
      current: { ...state, subject_id: subjectId, subject_version: 2 },
      contact: { id: subjectId, display_name: 'Цель', subject_version: 2, phones: [] },
    }),
  );
}

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;
let scopeController: AbortController;
let confirm: ReturnType<typeof vi.fn<(subject: string) => void>>;
let revoke: ReturnType<typeof vi.fn<(reason: BindingInvalidation) => void>>;
let refresh: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  if (typeof HTMLDialogElement.prototype.showModal !== 'function')
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    });
  if (typeof HTMLDialogElement.prototype.close !== 'function')
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient();
  scopeController = new AbortController();
  confirm = vi.fn();
  revoke = vi.fn();
  refresh = vi.fn();
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  client.clear();
  vi.unstubAllGlobals();
});

function render(subjectId = sourceId): void {
  act(() => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <ContactBinding
            access={{
              scope: { identity: 'synthetic-scope', signal: scopeController.signal },
              credentials: { mode: 'local', csrf: 'synthetic-csrf' },
              onAccessLost: vi.fn(),
            }}
            source={{ current: { ...state, subject_id: subjectId }, conversationId, accountId }}
            onBound={confirm}
            onRevoked={revoke}
            onRefresh={refresh}
          />
        </QueryClientProvider>
      </StrictMode>,
    );
  });
}

function route(respond: () => Response | Promise<Response> = bound) {
  const posts: { path: string; body: string; csrf: string | null }[] = [];
  vi.stubGlobal('fetch', (_url: URL, options: RequestInit) => {
    const path = new URL(_url).pathname;
    if (options.method === 'POST') {
      posts.push({
        path,
        body: typeof options.body === 'string' ? options.body : '',
        csrf: new Headers(options.headers).get('x-csrf-token'),
      });
      return Promise.resolve(respond());
    }
    return Promise.resolve(
      path.endsWith(targetId)
        ? detailsWire(94, 'Выбранный контакт')
        : listWire([contactWire(94, 'Выбранный контакт')]),
    );
  });
  return posts;
}

function button(label: string): HTMLButtonElement {
  const match = [...container.querySelectorAll('button')].find((el) => el.textContent === label);
  if (!match) throw new Error('Missing button ' + label);
  return match;
}

function click(label: string): void {
  act(() => {
    button(label).click();
  });
}

async function waitFor(expectation: () => void): Promise<void> {
  await vi.waitFor(async () => {
    await act(async () => {
      await Promise.resolve();
    });
    expectation();
  });
}

async function chooseExisting(): Promise<void> {
  click('Привязать к контакту');
  await waitFor(() => {
    expect(container.textContent).toContain('Выбранный контакт');
  });
  click('Выбранный контакт');
  await waitFor(() => {
    expect(button('Привязать выбранный контакт').disabled).toBe(false);
  });
}

it('uses the current source versions and the freshly read existing target once', async () => {
  const delayed = deferredResponse();
  const posts = route(() => delayed.promise);
  render();
  await chooseExisting();

  act(() => {
    const submit = button('Привязать выбранный контакт');
    submit.click();
    submit.click();
  });
  await waitFor(() => {
    expect(posts).toHaveLength(1);
  });
  expect(posts[0]).toMatchObject({
    path: '/api/v1/conversations/' + conversationId + '/bind',
    csrf: 'synthetic-csrf',
  });
  expect(JSON.parse(posts[0]?.body ?? '')).toMatchObject({
    source_subject_id: sourceId,
    account_id: accountId,
    expected_source_version: 7,
    expected_source_assignment_version: 13,
    expected_source_generation: 23,
    target: {
      kind: 'existing',
      contact_id: targetId,
      expected_version: 1,
      expected_assignment_version: 1,
      expected_generation: 1,
    },
  });

  delayed.resolve(bound());
  await waitFor(() => {
    expect(confirm).toHaveBeenCalledExactlyOnceWith(targetId);
  });
});

it('recovers an unknown result using the original path and the exact same payload', async () => {
  const posts = route(() =>
    posts.length === 1 ? errorResponse('COMMAND_OUTCOME_UNKNOWN', 409) : bound(),
  );
  render();
  await chooseExisting();
  click('Привязать выбранный контакт');
  await waitFor(() => {
    expect(container.textContent).toContain('Результат неизвестен.');
  });

  expect(confirm).not.toHaveBeenCalled();
  click('Проверить исходную привязку');
  await waitFor(() => {
    expect(confirm).toHaveBeenCalledExactlyOnceWith(targetId);
  });
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual(posts[0]);
});

it('requires current data after an active responsibility conflict', async () => {
  const posts = route(() => errorResponse('OWNERSHIP_CHANGED', 409));
  render();
  await chooseExisting();
  click('Привязать выбранный контакт');
  await waitFor(() => {
    expect(container.textContent).toContain('конфликт активного ответственного');
  });

  expect(button('Привязать выбранный контакт').disabled).toBe(true);
  expect(confirm).not.toHaveBeenCalled();
  click('Обновить данные диалога');
  expect(refresh).toHaveBeenCalledOnce();
  expect(posts).toHaveLength(1);
});

it.each([
  [401, 'SESSION_UNAVAILABLE', 'session'],
  [403, 'ACCESS_DENIED', 'subject'],
  [200, 'access_revoked', 'subject'],
] as const)(
  'discards the UI on %s %s without navigating to a target',
  async (status, code, reason) => {
    route(() =>
      status === 200 ? jsonResponse('{"status":"access_revoked"}') : errorResponse(code, status),
    );
    render();
    await chooseExisting();
    click('Привязать выбранный контакт');

    await waitFor(() => {
      expect(revoke).toHaveBeenCalledExactlyOnceWith(reason);
    });
    expect(confirm).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain('Выбранный контакт');
  },
);

it('ignores a late successful response after the selected subject changes', async () => {
  const delayed = deferredResponse();
  const posts = route(() => delayed.promise);
  render();
  await chooseExisting();
  click('Привязать выбранный контакт');
  await waitFor(() => {
    expect(posts).toHaveLength(1);
  });
  render(contactId(95));

  delayed.resolve(bound());
  await act(async () => {
    await Promise.resolve();
  });
  expect(confirm).not.toHaveBeenCalled();
  expect(revoke).not.toHaveBeenCalled();
  expect(container.querySelector('dialog[open]')).toBeNull();
  expect(client.getMutationCache().getAll()).toHaveLength(0);
});

it('rejects a successful wire response for a different target', async () => {
  route(() => bound(contactId(96)));
  render();
  await chooseExisting();
  click('Привязать выбранный контакт');

  await waitFor(() => {
    expect(container.textContent).toContain('Результат неизвестен.');
  });
  expect(confirm).not.toHaveBeenCalled();
});

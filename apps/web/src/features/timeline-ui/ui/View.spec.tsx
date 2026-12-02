import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MessageBoxMarkReadRequest } from '@app/contracts';
import type { MessageBoxHistoryEntry, MessageBoxHistoryMessage } from '@app/contracts';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TimelineView } from '../index';
import type { TimelineViewProps } from '../index';

const id = (n: number): string => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const stamp = '2026-01-01T00:00:00.000001+00:00';
const subject = id(1);
const work = id(2);
const user = id(3);
const next = 'opaque+/=?';
const read = vi.fn();
const accessLost = vi.fn();
const fence = {
  subject_id: subject,
  subject_version: 1,
  assignment_version: 2,
  dialog_generation: 3,
};

function message(
  n: number,
  patch: Partial<MessageBoxHistoryMessage> = {},
): MessageBoxHistoryMessage {
  return {
    kind: 'message',
    id: id(n),
    occurred_at: stamp,
    order_key: [stamp, stamp, work, '1', id(n)],
    session_id: work,
    conversation_id: id(4),
    external_message_id: 'shared-id',
    source: 'live',
    conversation_kind: 'group',
    account: { id: id(5), messenger: 'telegram', name: 'Канал A' },
    direction: 'inbound',
    author: { kind: 'peer', user_id: null, display_name: 'Алиса' },
    sender: { external_peer_id: 'group-member', username: 'alice', phone: null },
    status: null,
    provider_read: null,
    content: { kind: 'text', text: 'Сообщение ' + String(n) },
    attachments: [],
    ...patch,
  };
}

function page(items: MessageBoxHistoryEntry[], cursor: string | null = null): Response {
  return Response.json({
    ...fence,
    access_revision: 4,
    items,
    older_cursor: cursor,
    newer_cursor: null,
    has_more: cursor !== null,
  });
}

function fault(status: number, code: string): Response {
  return Response.json(
    { error: { code, message: 'Закрытые детали', correlationId: id(7) } },
    { status },
  );
}

interface Wire {
  url: URL;
  body: MessageBoxMarkReadRequest | null;
  init?: RequestInit;
}
let root: Root;
const host = document.body;
let client: QueryClient;
let scope: AbortController;
let visible: DocumentVisibilityState;
let offscreen: Set<string>;
let wire: Wire[];

function mockHttp(route: (request: Wire) => Response | Promise<Response>): void {
  vi.stubGlobal('fetch', (url: URL, init?: RequestInit) => {
    const request = {
      url,
      init,
      body:
        typeof init?.body === 'string'
          ? MessageBoxMarkReadRequest.parse(JSON.parse(init.body))
          : null,
    };
    wire.push(request);
    return Promise.resolve(route(request));
  });
}

function receipt(body: MessageBoxMarkReadRequest, accepted = body.message_ids): Response {
  return Response.json({
    subject_id: subject,
    session_id: work,
    accepted_message_ids: accepted,
    unread_count: 7,
  });
}

function base(): TimelineViewProps {
  return {
    access: {
      scope: { identity: 'fixture', signal: scope.signal },
      principal: {
        tenantId: id(20),
        userId: user,
        sessionId: id(21),
        membershipId: id(22),
        authKind: 'local_cookie',
        purpose: 'cabinet',
        role: 'manager',
        hasOwnerGrant: false,
        membershipRevision: '1',
        credentialRevision: '1',
        authRevision: '1',
      },
    },
    current: {
      ...fence,
      current_group_id: id(9),
      claim_group_ids: [],
      responsibility: { state: 'active', session_id: work, owner_user_id: user, group_id: id(9) },
    },
    csrfToken: 'synthetic-csrf',
    unreadCount: 123,
    onReadConfirmed: read,
    onAccessLost: accessLost,
  };
}

function tick(ms = 1): Promise<void> {
  return act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function render(patch: Partial<TimelineViewProps> = {}): Promise<void> {
  act(() => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <TimelineView {...base()} {...patch} />
        </QueryClientProvider>
      </StrictMode>,
    );
  });
  await tick();
}

async function click(label: string): Promise<void> {
  const target = [...host.querySelectorAll('button')].find(
    (button) => button.textContent === label,
  );
  expect(target).toBeDefined();
  act(() => {
    target?.click();
  });
  await tick();
}

const reads = () => wire.filter(({ body }) => body !== null);
const rowIds = () =>
  [...host.querySelectorAll('[data-message-id]')].map((node) =>
    node.getAttribute('data-message-id'),
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const y = offscreen.has(this.getAttribute('data-message-id') ?? '') ? 900 : 1;
    return new DOMRect(1, y, 240, 100);
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly report: (items: unknown[]) => void;
      constructor(report: (items: unknown[]) => void) {
        this.report = report;
      }
      observe(target: Element): void {
        this.report([
          { target, isIntersecting: true, intersectionRect: new DOMRect(0, 0, 10, 10) },
        ]);
      }
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, 'scrollBy', { configurable: true, value: vi.fn() });
  root = createRoot(host);
  client = new QueryClient();
  scope = new AbortController();
  visible = 'visible';
  offscreen = new Set();
  wire = [];
  vi.clearAllMocks();
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  client.clear();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollBy');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('sends exactly 100 then 20 visible IDs with the original read fences', async () => {
  const inbound = Array.from({ length: 120 }, (_, i) => message(100 + i));
  const hidden = message(300);
  offscreen.add(hidden.id);
  mockHttp(({ body, url }) => {
    if (body) return receipt(body, body.message_ids.slice(0, 1));
    return url.searchParams.has('cursor')
      ? page([...inbound.slice(0, 51), hidden, message(301, { session_id: id(32) })])
      : page([...inbound.slice(50), message(302, { direction: 'outbound' })], next);
  });

  await render({ modalOpen: true });
  await click('Загрузить более ранние');
  expect(wire.at(-1)?.url.searchParams.get('cursor')).toBe(next);
  expect(rowIds().slice(0, 120)).toEqual(inbound.map(({ id: value }) => value));
  visible = 'hidden';
  await render();
  await tick(300);
  expect(reads()).toHaveLength(0);
  visible = 'visible';
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await tick(198);
  expect(reads()).toHaveLength(0);
  await tick(2);
  await tick(201);

  const batches = reads();
  expect(batches.map(({ body }) => body?.message_ids.length)).toEqual([100, 20]);
  expect(new Set(batches.flatMap(({ body }) => body?.message_ids ?? []))).toEqual(
    new Set(inbound.map(({ id: value }) => value)),
  );
  expect(batches[0]?.body).toMatchObject({
    session_id: work,
    dialog_generation: 3,
    expected_assignment_version: 2,
  });
  expect(new Headers(batches[0]?.init?.headers).get('x-csrf-token')).toBe('synthetic-csrf');
  expect(host.textContent).toContain('Непрочитано: 7');
  expect(read).toHaveBeenCalledTimes(2);

  await render({ refreshVersion: 1 });
  await tick(600);
  expect(reads()).toHaveLength(2);
});

it('keeps unread unchanged after a malformed read and masks an explicit denial on retry', async () => {
  let first = true;
  mockHttp(({ body }) => {
    if (!body) return page([message(100)]);
    if (!first) return fault(403, 'csrf_invalid');
    first = false;
    return receipt(body, [id(999)]);
  });

  await render();
  await tick(600);
  expect(reads()).toHaveLength(1);
  expect(host.textContent).toContain('Непрочитано: 123');
  expect(host.textContent).toContain('Не удалось подтвердить прочтение.');
  expect(read).not.toHaveBeenCalled();

  await click('Повторить');
  await tick(250);
  expect(accessLost).toHaveBeenCalledOnce();
  expect(rowIds()).toEqual([]);
  expect(host.textContent).not.toContain('Закрытые детали');
});

it('discards an in-flight read result when the owning work generation changes', async () => {
  const inFlight = Promise.withResolvers<Response>();
  mockHttp(({ body }) => (body ? inFlight.promise : page([message(100)])));
  await render();
  await tick(205);
  const pending = reads()[0];
  const current = {
    ...base().current,
    dialog_generation: 4,
    responsibility: { state: 'none' } as const,
  };
  await render({ current });
  if (!pending?.body) throw new Error('Expected a pending read');
  inFlight.resolve(receipt(pending.body));
  await tick();

  expect(pending.init?.signal?.aborted).toBe(true);
  expect(read).not.toHaveBeenCalled();
  expect(host.textContent).toContain('Контекст диалога изменился.');
  expect(rowIds()).toEqual([]);
});

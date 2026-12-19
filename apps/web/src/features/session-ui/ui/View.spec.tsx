import { MessageBoxDeletionCommandRequest } from '@app/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SessionView } from '../index';
import type { SessionContext, SessionReplyContext } from '../index';

const id = (n: number): string => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const group = id(4);
const target = id(5);
const account = { accountId: id(6), conversationId: id(7), label: 'Учебный Telegram' };
const own = { state: 'active', session_id: id(8), owner_user_id: id(2), group_id: group } as const;
const none = { state: 'none' } as const;
const current = {
  subject_id: id(9),
  subject_version: 7,
  assignment_version: 2,
  dialog_generation: 3,
  current_group_id: group,
  responsibility: none,
  claim_group_ids: [],
};
const archiveResult = {
  current: { archived: true, subject_version: 8, dialog_generation: 4 },
  outcome: {
    subject_id: current.subject_id,
    operation: 'archive',
    applied_subject_version: 8,
    applied_dialog_generation: 4,
    send_reconciliation_required: false,
    cleanup: 'not_required',
  },
};
const error = (status: number, code = 'RESOURCE_UNAVAILABLE'): Response =>
  Response.json({ error: { code, message: 'private detail', correlationId: id(99) } }, { status });

let root: Root, client: QueryClient, scope: AbortController, context: SessionContext;
let deletionVersion: string, posts: { route: string; body: unknown; signal: AbortSignal | null }[];
const post = vi.fn<() => Response | Promise<Response>>();
const renderActions = vi.fn<(reply: SessionReplyContext | null) => null>(() => null);
const invalidated = vi.fn();

function read(route: string, operation: string): Response {
  if (route === 'deletion-preview') {
    const snapshot = context.current;
    return Response.json({
      subject_id: snapshot.subject_id,
      subject_version: snapshot.subject_version,
      assignment_version: snapshot.assignment_version,
      dialog_generation: snapshot.dialog_generation,
      archived: snapshot.dialog_generation === 4,
      deletion_version: deletionVersion,
      contact_preserved: true,
      active_session_id: null,
      available_operations: [operation],
      channels: ['telegram', 'whatsapp', 'max'].map((platform, index) => ({
        platform,
        account_id: id(30 + index),
        conversation_id: id(40 + index),
        label: null,
      })),
    });
  }
  return Response.json({
    current: context.current,
    requires_ack: true,
    targets: [{ id: target, name: 'Целевая' }],
    candidates: [{ account_id: id(6), conversation_id: id(7), is_original: true }],
  });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.body);
  client = new QueryClient();
  scope = new AbortController();
  context = {
    scope: { identity: 'cabinet-a', signal: scope.signal },
    current,
    channel: account,
    refreshVersion: 0,
    isStale: false,
    session: {
      state: 'authenticated',
      csrfToken: 'a'.repeat(43),
      expiresAt: '2030-01-01T00:00:00.000Z',
      principal: {
        tenantId: id(1),
        userId: id(2),
        membershipId: id(3),
        sessionId: id(10),
        role: 'tenant_admin',
        authKind: 'local_cookie',
        purpose: 'cabinet',
        hasOwnerGrant: false,
        membershipRevision: '1',
        credentialRevision: '1',
        authRevision: '1',
      },
    },
  };
  posts = [];
  deletionVersion = 'a'.repeat(64);
  invalidated.mockReset();
  post.mockReset().mockImplementation(() => error(500));
  renderActions.mockClear();
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => {
    const route = url.pathname.split('/').at(-1) ?? '';
    if (init.method !== 'POST') return read(route, url.searchParams.get('operation') ?? 'archive');
    expect(new Headers(init.headers).get('x-csrf-token')).toBe(context.session.csrfToken);
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    posts.push({ route, body, signal: init.signal ?? null });
    return post();
  });
});
afterEach(() => {
  act(root.unmount.bind(root));
  client.clear();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  vi.unstubAllGlobals();
});

function draw(patch: Partial<SessionContext> = {}): void {
  context = { ...context, ...patch };
  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <SessionView context={context} onInvalidate={invalidated} renderActions={renderActions} />
      </QueryClientProvider>,
    );
  });
}
function button(label: string): HTMLButtonElement {
  const result = [...document.querySelectorAll('button')].find(
    (item) => item.textContent === label,
  );
  if (!result) throw Error('Missing button ' + label);
  return result;
}
function click(label: string): void {
  const target = button(label);
  act(target.click.bind(target));
}
function select(value: string): void {
  const field = document.querySelector('select');
  if (!field) throw Error('Missing selector');
  act(() => {
    field.value = value;
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
async function visible(text: string): Promise<void> {
  await vi.waitFor(async () => {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(document.body.textContent).toContain(text);
  });
}
async function archive(): Promise<void> {
  await visible('Архивировать диалог');
  click('Архивировать диалог');
  click('Подтвердить архивирование');
}
const sessionResult = (state: SessionContext['current']): Response =>
  Response.json({
    current: state,
    outcome: { subject_id: state.subject_id, version: state.subject_version },
  });

it.each([
  ['Начать сессию', 'start', none, own],
  ['Завершить сессию', 'close', own, none],
] as const)('S1 sends one explicit command for %s', async (label, action, before, after) => {
  draw({ current: { ...current, responsibility: before } });
  await visible(label);
  expect(posts).toHaveLength(0);
  post.mockReturnValue(sessionResult({ ...current, responsibility: after, subject_version: 8 }));
  act(() => {
    button(label).click();
    button(label).click();
  });
  await visible('Действие подтверждено.');
  expect(posts).toHaveLength(1);
  expect(posts[0]?.body).toMatchObject({ action, expected_version: 7, dialog_generation: 3 });
});
it('S1/S2 requires a permitted claim group and fences the losing claimant', async () => {
  draw({ current: { ...current, current_group_id: null } });
  await visible('Нет доступных групп');
  expect(button('Забрать сессию').disabled).toBe(true);
  draw({ current: { ...context.current, claim_group_ids: [group] }, refreshVersion: 1 });
  await visible('Группа для захвата');
  select(group);
  post.mockReturnValue(error(409, 'VERSION_CONFLICT'));
  click('Забрать сессию');
  await visible('подтвердите действие заново');
  draw({
    current: { ...current, subject_version: 8, responsibility: { ...own, owner_user_id: id(61) } },
  });
  await visible(id(61));
  expect(posts[0]?.body).toMatchObject({ action: 'takeover', group_id: group });
});
it('T1 cancels safely and masks a transfer that revokes access', async () => {
  draw();
  await visible('Перенести в другую группу');
  click('Перенести в другую группу');
  click('Закрыть');
  expect(post).not.toHaveBeenCalled();
  click('Перенести в другую группу');
  select(target);
  post.mockReturnValue(Response.json({ status: 'access_revoked' }));
  click('Подтвердить передачу');
  await visible('Доступ к диалогу закрыт');
  expect(invalidated).toHaveBeenCalledExactlyOnceWith('access-lost');
  expect(posts[0]?.body).toMatchObject({ target_group_id: target });
});
it('T2 requires the exact eligible account for composer and call', async () => {
  draw({ current: { ...current, responsibility: own } });
  await visible('Подтвердить исходящий канал');
  click('Подтвердить исходящий канал');
  post.mockReturnValue(
    Response.json({
      consent_id: id(20),
      consent_version: 1,
      assignment_version: 2,
      account_id: account.accountId,
    }),
  );
  click('Подтвердить канал');
  await visible('Владелец сессии: вы');
  expect(renderActions.mock.lastCall?.[0]?.accountId).toBe(account.accountId);
  expect(posts[0]?.body).toMatchObject({ account_id: account.accountId });
  draw({
    channel: { ...account, accountId: id(90) },
    current: { ...context.current, assignment_version: 3 },
  });
  await visible('Выберите доступный исходящий канал');
  expect(renderActions).toHaveBeenLastCalledWith(null);
});
it.each(['archive', 'purge'] as const)(
  'D1/D3 refreshes the %s preview after conflict',
  async (operation) => {
    const open = operation === 'archive' ? 'Архивировать диалог' : 'Очистить историю';
    const confirm =
      operation === 'archive' ? 'Подтвердить архивирование' : 'Подтвердить очистку истории';
    async function prepare() {
      await visible(open);
      click(open);
      await visible('Telegram');
      expect(document.querySelectorAll('dialog li')).toHaveLength(3);
    }
    draw();
    post.mockReturnValue(error(409, 'VERSION_CONFLICT'));
    await prepare();
    click(confirm);
    await visible('подтвердите действие заново');
    deletionVersion = 'b'.repeat(64);
    draw({ refreshVersion: 1 });
    const result = { ...archiveResult, outcome: { ...archiveResult.outcome, operation } };
    post.mockReturnValue(Response.json(result));
    await prepare();
    click(confirm);
    await visible('Диалог в архиве.');
    const [first, second] = posts.map(({ body }) => MessageBoxDeletionCommandRequest.parse(body));
    expect(first).toMatchObject({ operation, deletion_version: 'a'.repeat(64) });
    expect(second).toMatchObject({ operation, deletion_version: deletionVersion });
    expect(first?.idempotency_key).not.toBe(second?.idempotency_key);
  },
);
it.each([false, true])(
  'D2 retains the archive attempt (server reported unknown: %s)',
  async (reported) => {
    if (reported) post.mockReturnValue(error(409, 'COMMAND_OUTCOME_UNKNOWN'));
    else post.mockRejectedValue(Error('lost response'));
    draw();
    await archive();
    await visible('Исход команды неизвестен');
    act(() => void window.dispatchEvent(new Event('online')));
    draw({ refreshVersion: 1 });
    await visible('Проверить исход удаления');
    expect(invalidated).toHaveBeenCalledExactlyOnceWith('unknown');
    expect(posts).toMatchObject([
      { body: { operation: 'archive', deletion_version: deletionVersion } },
    ]);
  },
);
it('R1 aborts a command on scope revoke and discards its late success', async () => {
  const pending = Promise.withResolvers<Response>();
  post.mockReturnValue(pending.promise);
  draw();
  await archive();
  await visible('Выполняем команду');
  act(scope.abort.bind(scope));
  pending.resolve(Response.json(archiveResult));
  await visible('Доступ к диалогу закрыт');
  expect(posts[0]?.signal?.aborted).toBe(true);
  expect(invalidated).toHaveBeenCalledExactlyOnceWith('access-lost');
});

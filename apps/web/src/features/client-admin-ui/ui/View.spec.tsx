import { act } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import {
  groupId,
  password,
  session,
  overview,
  json,
  memberResponse,
  error,
  mount,
  form,
  fill,
  submit,
  click,
  waitText,
  fillCreate,
} from './client-admin-ui.fixture';

function requestBody(input: RequestInit | undefined): unknown {
  expect(typeof input?.body).toBe('string');
  if (typeof input?.body !== 'string') throw new Error('Expected JSON request body');
  const decoded: unknown = JSON.parse(input.body);
  return decoded;
}
function expectNoPasswordMutationCache(client: QueryClient): void {
  expect(
    JSON.stringify(
      client
        .getMutationCache()
        .getAll()
        .map((entry) => entry.state.variables),
    ),
  ).not.toContain(password);
}
function expectNoPasswordQueryCache(client: QueryClient): void {
  expect(
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map((entry) => entry.state.data),
    ),
  ).not.toContain(password);
}
it.each(['manager', 'supervisor'] as const)(
  'denies %s without issuing admin requests',
  async (role) => {
    const ui = await mount(() => json(overview()), session(role, false));
    expect(ui.container.textContent).toContain('недоступно');
    expect(ui.fetchMock).not.toHaveBeenCalled();
  },
);
it('hides owner writes from ordinary tenant admin while preserving selected-empty', async () => {
  const ui = await mount(() => json(overview('Владелец A', true)), session('tenant_admin', false));
  await waitText(ui.container, 'Владелец A');
  await click(ui.container, 'Владелец A');
  expect(ui.container.textContent).toContain('только действующий владелец');
  expect(ui.container.textContent).toContain('запрещена (пустой выбор)');
  expect(ui.container.querySelector('form[aria-label="Изменить сотрудника"]')).toBeNull();
  expect(ui.container.textContent).not.toContain('platform');
});
it('snapshots a private password once, blocks duplicate submit and sends selected-empty exactly', async () => {
  const pending = Promise.withResolvers<Response>();
  let sent: RequestInit | undefined;
  const ui = await mount((_url, init) => {
    if (init?.method === 'POST') {
      sent = init;
      return pending.promise;
    }
    return json(overview());
  });
  await waitText(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Создать сотрудника');
  fillCreate(target);
  await act(async () => {
    target.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    target.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(sent).toBeDefined();
  });
  expect(requestBody(sent)).toEqual({
    email: 'new@example.invalid',
    name: 'Новый сотрудник',
    role: 'manager',
    password,
    groupIds: [],
    policy: { mode: 'selected', accountIds: [] },
  });
  expect(ui.fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST')).toHaveLength(1);
  expect(new Headers(sent?.headers).get('X-CSRF-Token')).toBe('s'.repeat(43));
  expect(target.elements.namedItem('password')).toHaveProperty('value', '');
  expectNoPasswordMutationCache(ui.client);
  await act(async () => {
    pending.resolve(memberResponse());
    await Promise.resolve();
  });
  await waitText(ui.container, 'Сервер подтвердил изменение');
  expectNoPasswordQueryCache(ui.client);
});
it('rejects short passwords without sending a mutation', async () => {
  const ui = await mount(() => json(overview()));
  await waitText(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Создать сотрудника');
  fillCreate(target);
  fill(target, 'password', 'short');
  await submit(target);
  expect(ui.container.textContent).toContain('не менее 12');
  expect(ui.fetchMock.mock.calls.some((call) => call[1]?.method === 'POST')).toBe(false);
});
it('patches the exact decimal identity version without using the numeric access version', async () => {
  let sent: RequestInit | undefined;
  const ui = await mount((_url, init) => {
    if (init?.method === 'PATCH') {
      sent = init;
      return memberResponse('Новое имя');
    }
    return json(overview());
  });
  await waitText(ui.container, 'Сотрудник A');
  await click(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Изменить сотрудника');
  fill(target, 'name', 'Новое имя');
  await submit(target);
  await vi.waitFor(() => {
    expect(sent).toBeDefined();
  });
  expect(requestBody(sent)).toEqual({
    expectedConfigVersion: '9007199254740993',
    name: 'Новое имя',
    role: 'manager',
    enabled: true,
  });
});
it('renames a group with its own numeric version and exposes the supported confirmed delete', async () => {
  let sent: RequestInit | undefined;
  const ui = await mount((url, init) => {
    if (init?.method === 'PATCH') {
      expect(url.pathname).toBe('/api/v1/groups/' + groupId);
      sent = init;
      return json({ id: groupId, name: 'Группа новая', configVersion: 4 });
    }
    return json(overview());
  });
  await waitText(ui.container, 'Группа A');
  await click(ui.container, 'Группа A');
  const target = form(ui.container, 'Переименовать группу');
  fill(target, 'name', 'Группа новая');
  await submit(target);
  expect(requestBody(sent)).toEqual({ name: 'Группа новая', expectedVersion: 3 });
  expect(
    [...ui.container.querySelectorAll('button')].some((button) =>
      button.textContent.includes('Удалить'),
    ),
  ).toBe(true);
});
it('requires review after generic conflict and refreshes the winner without replaying a stale PATCH', async () => {
  let writes = 0;
  const ui = await mount((_url, init) => {
    if (init?.method === 'PATCH') {
      writes += 1;
      return error('VERSION_CONFLICT', 409);
    }
    return json(overview(writes ? 'Победитель' : 'Сотрудник A'));
  });
  await waitText(ui.container, 'Сотрудник A');
  await click(ui.container, 'Сотрудник A');
  await submit(form(ui.container, 'Изменить сотрудника'));
  await waitText(ui.container, 'Изменение отклонено');
  await click(ui.container, 'Обновить данные');
  await waitText(ui.container, 'Победитель');
  expect(writes).toBe(1);
  expect(ui.container.textContent).not.toContain('LAST_OWNER');
});
it('keeps an uncertain creation locked after a network failure and never replays on refresh', async () => {
  let writes = 0;
  const ui = await mount((_url, init) => {
    if (init?.method === 'POST') {
      writes += 1;
      return Promise.reject(new Error('synthetic network loss'));
    }
    return json(overview());
  });
  await waitText(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Создать сотрудника');
  fillCreate(target);
  await submit(target);
  await waitText(ui.container, 'могло сохраниться');
  await click(ui.container, 'Обновить данные');
  expect(writes).toBe(1);
  expect(form(ui.container, 'Создать сотрудника').querySelector('fieldset')).toHaveProperty(
    'disabled',
    true,
  );
});
it('survives StrictMode and discards late old-scope data after abort and replacement', async () => {
  const pending = Promise.withResolvers<Response>();
  let current = false;
  const ui = await mount(
    () => (current ? json(overview('Текущий B')) : pending.promise),
    session(),
    true,
  );
  await act(async () => {
    ui.controller.abort();
    await Promise.resolve();
  });
  current = true;
  const next = new AbortController();
  await ui.render({
    session: session(),
    scope: { identity: 'server-session-B', signal: next.signal },
  });
  await waitText(ui.container, 'Текущий B');
  await act(async () => {
    pending.resolve(json(overview('Поздний A')));
    await Promise.resolve();
  });
  expect(ui.container.textContent).not.toContain('Поздний A');
  expect(
    JSON.stringify(
      ui.client
        .getQueryCache()
        .getAll()
        .map((entry) => entry.state.data),
    ),
  ).not.toContain('Поздний A');
});
it('hides data and removes only own caches when an admin read returns 401', async () => {
  let revoked = false;
  const ui = await mount(() => (revoked ? error('SESSION_UNAVAILABLE', 401) : json(overview())));
  await waitText(ui.container, 'Сотрудник A');
  ui.client.setQueryData(['unrelated-fixture'], 'preserved');
  revoked = true;
  await click(ui.container, 'Обновить данные');
  await waitText(ui.container, 'Данные скрыты');
  expect(ui.container.textContent).not.toContain('Сотрудник A');
  expect(ui.client.getQueryData(['unrelated-fixture'])).toBe('preserved');
  expect(
    ui.client
      .getQueryCache()
      .findAll({ queryKey: ['client-admin'] })
      .every((entry) => entry.state.data === undefined),
  ).toBe(true);
});

it('keeps COMMAND_OUTCOME_UNKNOWN 409 uncertain and locked across a safe read refresh', async () => {
  let writes = 0;
  let reads = 0;
  const ui = await mount((_url, init) => {
    if (init?.method === 'POST') {
      writes += 1;
      return error('COMMAND_OUTCOME_UNKNOWN', 409);
    }
    reads += 1;
    return json(overview());
  });
  await waitText(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Создать сотрудника');
  fillCreate(target);
  await submit(target);
  await waitText(ui.container, 'могло сохраниться');
  expect(form(ui.container, 'Создать сотрудника').querySelector('fieldset')).toHaveProperty(
    'disabled',
    true,
  );
  await click(ui.container, 'Обновить данные');
  await vi.waitFor(() => {
    expect(reads).toBeGreaterThan(1);
  });
  expect(form(ui.container, 'Создать сотрудника').querySelector('fieldset')).toHaveProperty(
    'disabled',
    true,
  );
  await submit(form(ui.container, 'Создать сотрудника'));
  expect(writes).toBe(1);
  expect(ui.container.textContent).toContain('могло сохраниться');
});

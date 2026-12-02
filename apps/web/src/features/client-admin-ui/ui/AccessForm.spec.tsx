import { act } from 'react';
import { expect, it, vi } from 'vitest';
import {
  mount,
  session,
  overview,
  json,
  error,
  groupId,
  form,
  fill,
  submit,
  click,
  waitText,
} from './client-admin-ui.fixture';
const accountId = '66666666-6666-4666-8666-666666666666';
const userId = '22222222-2222-4222-8222-222222222222';
const account = {
  id: accountId,
  provider: 'telegram',
  name: 'Канал A',
  enabled: false,
  archived: false,
  configVersion: 99,
  accountGeneration: 2,
  resourceRevision: 3,
  connected: null,
  readiness: 'disabled',
};
const policy = {
  userId,
  identityConfigVersion: '9007199254740994',
  accessConfigVersion: 8,
  accessRevision: 12,
  groupIds: [groupId],
  policy: { mode: 'selected', accountIds: [] },
};
function body(init?: RequestInit): unknown {
  if (typeof init?.body !== 'string') throw new Error('Expected body');
  const parsed: unknown = JSON.parse(init.body);
  return parsed;
}
function checkbox(target: HTMLFormElement, name: string, checked: boolean) {
  const input = target.querySelector('input[name="' + name + '"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('Missing checkbox');
  input.checked = checked;
}
it('sends separate identity and access CAS for user groups', async () => {
  let command: unknown;
  const ui = await mount((_url, init) => {
    if (init?.method === 'PUT') {
      command = body(init);
      return json(policy);
    }
    return json(overview());
  });
  await waitText(ui.container, 'Сотрудник A');
  await click(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Группы сотрудника');
  checkbox(target, 'groupIds', false);
  await submit(target);
  await waitText(ui.container, 'Сервер подтвердил изменение');
  expect(command).toEqual({
    expectedIdentityConfigVersion: '9007199254740993',
    expectedAccessConfigVersion: 7,
    groupIds: [],
  });
});
it.each(['inherit', 'selected-empty', 'selected-account'] as const)(
  'preserves %s policy exactly and does not confuse disabled with unavailable configuration',
  async (mode) => {
    let command: unknown;
    const ui = await mount(
      (_url, init) => {
        if (init?.method === 'PUT') {
          command = body(init);
          return json(policy);
        }
        return json(overview());
      },
      session(),
      false,
      () => json({ accounts: [account] }),
    );
    await waitText(ui.container, 'Сотрудник A');
    await click(ui.container, 'Сотрудник A');
    const target = form(ui.container, 'Политика сотрудника');
    fill(target, 'policy', mode === 'inherit' ? 'inherit' : 'selected');
    checkbox(target, 'accountIds', mode === 'selected-account');
    await submit(target);
    await waitText(ui.container, 'Сервер подтвердил изменение');
    expect(command).toEqual({
      expectedIdentityConfigVersion: '9007199254740993',
      expectedAccessConfigVersion: 7,
      policy:
        mode === 'inherit'
          ? { mode: 'inherit' }
          : { mode: 'selected', accountIds: mode === 'selected-account' ? [accountId] : [] },
    });
  },
);
it('confirms group deletion and sends current version for a 204 response', async () => {
  let command: unknown;
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const ui = await mount((_url, init) => {
    if (init?.method === 'DELETE') {
      command = body(init);
      return new Response(null, { status: 204 });
    }
    return json(overview());
  });
  await waitText(ui.container, 'Группа A');
  await click(ui.container, 'Группа A');
  await click(ui.container, 'Удалить группу');
  expect(command).toBeUndefined();
  confirm.mockReturnValue(true);
  await click(ui.container, 'Удалить группу');
  await waitText(ui.container, 'Сервер подтвердил изменение');
  expect(command).toEqual({ expectedVersion: 3 });
});
it('shows referenced or stale group refusal without detach or automatic retry', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const ui = await mount((_url, init) =>
    init?.method === 'DELETE' ? error('VERSION_CONFLICT', 409) : json(overview()),
  );
  await waitText(ui.container, 'Группа A');
  await click(ui.container, 'Группа A');
  await click(ui.container, 'Удалить группу');
  await waitText(ui.container, 'Изменение отклонено');
  expect(ui.fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1);
});
it('reads account access revision instead of provider configuration revision before assignments', async () => {
  let command: unknown;
  const ui = await mount(
    (url, init) => {
      if (url.pathname.includes('/accounts/')) {
        if (init?.method === 'PUT') command = body(init);
        return json({ accountId, accessConfigVersion: 4, accessRevision: 8, groupIds: [] });
      }
      return json(overview());
    },
    session(),
    false,
    () => json({ accounts: [account] }),
  );
  await waitText(ui.container, 'Канал A');
  const select = ui.container.querySelector('section[aria-label="Группы каналов"] select');
  if (!(select instanceof HTMLSelectElement)) throw new Error('Missing account selector');
  await act(async () => {
    select.value = accountId;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await Promise.resolve();
  });
  await waitText(ui.container, 'Сохранить группы канала');
  const target = form(ui.container, 'Назначения канала');
  checkbox(target, 'groupIds', true);
  await submit(target);
  await waitText(ui.container, 'Сервер подтвердил изменение');
  expect(command).toEqual({ expectedAccessConfigVersion: 4, groupIds: [groupId] });
});
it('keeps server-denied selected accounts denied without success or replay', async () => {
  const ui = await mount(
    (_url, init) => (init?.method === 'PUT' ? error('ACCESS_DENIED', 403) : json(overview())),
    session(),
    false,
    () => json({ accounts: [account] }),
  );
  await waitText(ui.container, 'Сотрудник A');
  await click(ui.container, 'Сотрудник A');
  const target = form(ui.container, 'Политика сотрудника');
  checkbox(target, 'accountIds', true);
  await submit(target);
  await waitText(ui.container, 'Сервер запретил это действие');
  expect(ui.container.textContent).not.toContain('Сервер подтвердил');
  expect(ui.fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(1);
});
it('blocks policy writes before page two and preserves the stored selected account until explicit deselection', async () => {
  let command: unknown;
  const first = Array.from({ length: 100 }, (_, index) => ({
    ...account,
    id: '10000000-0000-4000-8000-' + String(index).padStart(12, '0'),
    name: 'Канал ' + String(index),
  }));
  const stored = overview();
  const member = stored.items[0];
  if (!member) throw new Error('Missing fixture member');
  member.policy = { mode: 'selected', accountIds: [accountId] };
  const ui = await mount(
    (_url, init) => {
      if (init?.method === 'PUT') {
        command = body(init);
        return json(policy);
      }
      return json(stored);
    },
    session(),
    false,
    (url) => json({ accounts: url.searchParams.has('after') ? [account] : first }),
  );
  await waitText(ui.container, 'Сотрудник A');
  await click(ui.container, 'Сотрудник A');
  await submit(form(ui.container, 'Политика сотрудника'));
  expect(command).toBeUndefined();
  await click(ui.container, 'Ещё каналы кабинета');
  await waitText(ui.container, 'Канал A');
  const target = form(ui.container, 'Политика сотрудника');
  const selected = target.querySelector('input[value="' + accountId + '"]');
  if (!(selected instanceof HTMLInputElement)) throw new Error('Missing retained selection');
  expect(selected.checked).toBe(true);
  selected.checked = false;
  await submit(target);
  await waitText(ui.container, 'Сервер подтвердил изменение');
  expect(command).toEqual({
    expectedIdentityConfigVersion: '9007199254740993',
    expectedAccessConfigVersion: 7,
    policy: { mode: 'selected', accountIds: [] },
  });
});
it('requires successful read and conscious acknowledgement after uncertain mutation before a new command', async () => {
  let writes = 0;
  const ui = await mount((_url, init) => {
    if (init?.method === 'PUT') {
      writes++;
      return Promise.reject(new TypeError('synthetic uncertainty'));
    }
    return json(overview());
  });
  await waitText(ui.container, 'Сотрудник A');
  await click(ui.container, 'Обновить данные');
  await vi.waitFor(() => {
    expect(ui.container.querySelector('fieldset')?.disabled).toBe(false);
  });
  await click(ui.container, 'Сотрудник A');
  await submit(form(ui.container, 'Группы сотрудника'));
  await waitText(ui.container, 'Изменение могло сохраниться');
  await click(ui.container, 'Данные проверены, продолжить');
  expect(writes).toBe(1);
  await click(ui.container, 'Обновить данные');
  await vi.waitFor(() => {
    const button = [...ui.container.querySelectorAll('button')].find(
      (item) => item.textContent === 'Данные проверены, продолжить',
    );
    expect(button?.disabled).toBe(false);
  });
  expect(writes).toBe(1);
  await click(ui.container, 'Данные проверены, продолжить');
  await submit(form(ui.container, 'Группы сотрудника'));
  await vi.waitFor(() => {
    expect(writes).toBe(2);
  });
});

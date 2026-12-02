import { act } from 'react';
import { expect, it } from 'vitest';
import {
  mountPlatform,
  response,
  denied,
  platformSession,
  provisioned,
  workspace,
  privatePassword,
  waitForText,
  press,
  getForm,
  value,
  send,
  createWorkspace,
  body,
  cacheValues,
} from './platform-ui.fixture';

it('opens the platform view without requesting a cabinet session in StrictMode', async () => {
  const ui = await mountPlatform(() => response({ state: 'anonymous' }), true);
  await waitForText(ui.container, 'Вход администратора платформы');
  expect(
    ui.fetchMock.mock.calls.every(([url]) =>
      (url instanceof Request ? url.url : url.toString()).includes('/platform/auth/session'),
    ),
  ).toBe(true);
  expect(ui.container.textContent).not.toContain('Создать клиентский кабинет');
});
it('uses only platform bootstrap and CSRF, clears password and never caches credentials', async () => {
  const ui = await mountPlatform((url, init) => {
    if (url.pathname.endsWith('/bootstrap'))
      return response({ state: 'anonymous', csrfToken: 'b'.repeat(43) });
    if (url.pathname.endsWith('/login')) {
      expect(new Headers(init?.headers).get('X-CSRF-Token')).toBe('b'.repeat(43));
      expect(body(init)).toEqual({ email: 'platform@example.invalid', password: privatePassword });
      return response(platformSession);
    }
    return response({ state: 'anonymous' });
  });
  await waitForText(ui.container, 'Вход администратора платформы');
  const form = getForm(ui.container, 'Вход администратора платформы');
  value(form, 'email', 'platform@example.invalid');
  value(form, 'password', privatePassword);
  await send(form);
  await waitForText(ui.container, 'Создать клиентский кабинет');
  expect(cacheValues(ui.client)).not.toContain(privatePassword);
  expect(cacheValues(ui.client)).not.toContain(platformSession.csrfToken);
});
it('retains the original private intent after unknown outcome and reconciles only on explicit action', async () => {
  const commands: unknown[] = [];
  const ui = await mountPlatform((url, init) => {
    if (url.pathname.endsWith('/workspaces')) {
      commands.push(body(init));
      if (commands.length === 1) return Promise.reject(new TypeError('synthetic network failure'));
      return response(provisioned);
    }
    return response(platformSession);
  });
  await waitForText(ui.container, 'Создать клиентский кабинет');
  await createWorkspace(ui.container);
  await waitForText(ui.container, 'Результат неизвестен');
  expect(commands).toHaveLength(1);
  expect(cacheValues(ui.client)).not.toContain(privatePassword);
  await press(ui.container, 'Сверить исходное создание');
  await waitForText(ui.container, 'Создание подтверждено сервером');
  expect(commands).toHaveLength(2);
  expect(commands[1]).toEqual(commands[0]);
  expect(cacheValues(ui.client)).not.toContain(privatePassword);
});
it('blocks duplicate provisioning and does not show active before the server confirms it', async () => {
  const pending = Promise.withResolvers<Response>();
  const ui = await mountPlatform((url) =>
    url.pathname.endsWith('/workspaces') ? pending.promise : response(platformSession),
  );
  await waitForText(ui.container, 'Создать клиентский кабинет');
  await createWorkspace(ui.container);
  await createWorkspace(ui.container);
  expect(ui.fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  expect(ui.container.textContent).not.toContain('состояние: Активен');
  await act(async () => {
    await Promise.resolve();
    pending.resolve(response(provisioned));
  });
  await waitForText(ui.container, 'состояние: Активен');
});
it('requires current lifecycle revision and discards stale state after a conflict without retry', async () => {
  let mutations = 0;
  const ui = await mountPlatform((url, init) => {
    if (url.pathname.endsWith('/lifecycle')) {
      if (init?.method === 'PATCH') {
        mutations++;
        expect(body(init)).toEqual({ targetState: 'suspended', expectedLifecycleRevision: 7 });
        return denied(409);
      }
      return response(workspace);
    }
    return response(platformSession);
  });
  await waitForText(ui.container, 'Проверить известный кабинет');
  const form = getForm(ui.container, 'Проверить известный кабинет');
  value(form, 'workspaceId', workspace.id);
  await send(form);
  await waitForText(ui.container, 'Версия: 7');
  await send(getForm(ui.container, 'Изменить состояние'));
  await waitForText(ui.container, 'Изменение отклонено');
  expect(ui.container.textContent).not.toContain('Версия: 7');
  expect(mutations).toBe(1);
});
it('closes protected data after actual unauthorized response and never resurrects late provisioning', async () => {
  const pending = Promise.withResolvers<Response>();
  const ui = await mountPlatform((url) =>
    url.pathname.endsWith('/workspaces') ? pending.promise : response(platformSession),
  );
  await waitForText(ui.container, 'Создать клиентский кабинет');
  await createWorkspace(ui.container);
  await press(ui.container, 'Выйти из платформы');
  await act(async () => {
    await Promise.resolve();
    pending.resolve(response(provisioned));
  });
  expect(ui.container.textContent).not.toContain(provisioned.tenantId);
  expect(ui.container.textContent).not.toContain('Создать клиентский кабинет');
});
it('clears private intents and caches on unmount while a provisioning response is pending', async () => {
  const pending = Promise.withResolvers<Response>();
  const ui = await mountPlatform((url) =>
    url.pathname.endsWith('/workspaces') ? pending.promise : response(platformSession),
  );
  await waitForText(ui.container, 'Создать клиентский кабинет');
  await createWorkspace(ui.container);
  await ui.unmount();
  await act(async () => {
    await Promise.resolve();
    pending.resolve(response(provisioned));
  });
  expect(cacheValues(ui.client)).not.toContain(privatePassword);
  expect(ui.client.getQueryCache().getAll()).toHaveLength(0);
  expect(ui.client.getMutationCache().getAll()).toHaveLength(0);
});
it('hides protected results on a 401 from workspace inspection', async () => {
  const ui = await mountPlatform((url) =>
    url.pathname.endsWith('/lifecycle') ? denied(401) : response(platformSession),
  );
  await waitForText(ui.container, 'Проверить известный кабинет');
  const form = getForm(ui.container, 'Проверить известный кабинет');
  value(form, 'workspaceId', workspace.id);
  await send(form);
  await waitForText(ui.container, 'Доступ закрыт');
  expect(ui.container.textContent).not.toContain('Создать клиентский кабинет');
});

it('isolates an unresolved provisioning intent from lifecycle actions until explicit recovery', async () => {
  const commands: unknown[] = [];
  let reads = 0;
  const ui = await mountPlatform((url, init) => {
    if (url.pathname.endsWith('/lifecycle')) {
      reads++;
      return denied(403);
    }
    if (url.pathname.endsWith('/workspaces')) {
      commands.push(body(init));
      return commands.length === 1
        ? Promise.reject(new TypeError('synthetic uncertainty'))
        : response(provisioned);
    }
    return response(platformSession);
  });
  await waitForText(ui.container, 'Создать клиентский кабинет');
  await createWorkspace(ui.container);
  await waitForText(ui.container, 'Результат неизвестен');
  const form = getForm(ui.container, 'Проверить известный кабинет');
  value(form, 'workspaceId', workspace.id);
  await send(form);
  expect(reads).toBe(0);
  await press(ui.container, 'Сверить исходное создание');
  await waitForText(ui.container, 'Создание подтверждено сервером');
  expect(commands).toHaveLength(2);
  expect(commands[1]).toEqual(commands[0]);
});
it('fences a pending logout against a new session check and hides all protected data immediately', async () => {
  const pending = Promise.withResolvers<Response>();
  let reads = 0;
  const ui = await mountPlatform((url) => {
    if (url.pathname.endsWith('/logout')) return pending.promise;
    reads++;
    return response(platformSession);
  });
  await waitForText(ui.container, 'Создать клиентский кабинет');
  const initialReads = reads;
  await press(ui.container, 'Выйти из платформы');
  await press(ui.container, 'Проверить платформенную сессию');
  expect(reads).toBe(initialReads);
  expect(ui.container.textContent).not.toContain('Создать клиентский кабинет');
  await act(async () => {
    pending.resolve(response({ state: 'anonymous', revocation: 'confirmed' }));
    await Promise.resolve();
  });
  await waitForText(ui.container, 'Выход подтверждён сервером');
});

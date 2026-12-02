import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import {
  platformLogin,
  provision,
  localLogin,
  createGroup,
  createManager,
  createAccount,
  layouts,
  saveAndReload,
} from './client-admin.fixture';
test('actual platform provisioning and isolated tenant administration through the bound Page', async ({
  browser,
  page,
}) => {
  await platformLogin(page);
  const platformCookies = await page.context().cookies();
  expect(
    platformCookies.some(
      (cookie) =>
        cookie.name === 'mb_platform_session' &&
        cookie.httpOnly &&
        cookie.path === '/api/v1/platform',
    ),
  ).toBe(true);
  const tenantA = await provision(page, 'A');
  const tenantB = await provision(page, 'B');
  expect(tenantA).not.toBe(tenantB);
  writeFileSync('/evidence/created-tenants.json', JSON.stringify({ tenantA, tenantB }));
  const ownerContext = await browser.newContext({
    hasTouch: true,
    viewport: { width: 375, height: 900 },
  });
  const owner = await ownerContext.newPage();
  await localLogin(owner, tenantA, 'a');
  await expect(
    owner.getByRole('heading', { name: 'Управление своим кабинетом', exact: true }),
  ).toBeVisible();
  await createGroup(owner);
  await createManager(owner);
  await createAccount(owner);
  await owner.getByLabel('Канал кабинета', { exact: true }).selectOption({ label: 'Канал A' });
  const assignments = owner.getByRole('form', { name: 'Назначения канала', exact: true });
  await assignments.getByLabel('Группа A', { exact: true }).check();
  await saveAndReload(
    owner,
    assignments.getByRole('button', { name: 'Сохранить группы канала', exact: true }),
    '/groups',
  );
  await owner.getByLabel('Канал кабинета', { exact: true }).selectOption({ label: 'Канал A' });
  await expect(assignments.getByLabel('Группа A', { exact: true })).toBeChecked();
  await owner.getByRole('button', { name: 'Менеджер A', exact: true }).tap();
  const policy = owner.getByRole('form', { name: 'Политика сотрудника', exact: true });
  await policy.getByLabel('Канал A', { exact: true }).check();
  await saveAndReload(
    owner,
    policy.getByRole('button', { name: 'Сохранить политику сотрудника', exact: true }),
    '/send-policy',
  );
  await owner.getByRole('button', { name: 'Менеджер A', exact: true }).tap();
  await expect(policy.getByLabel('Канал A', { exact: true })).toBeChecked();
  await policy.getByLabel('Канал A', { exact: true }).uncheck();
  await saveAndReload(
    owner,
    policy.getByRole('button', { name: 'Сохранить политику сотрудника', exact: true }),
    '/send-policy',
  );
  await owner.getByRole('button', { name: 'Менеджер A', exact: true }).tap();
  await expect(
    owner.getByText('Политика отправки: запрещена (пустой выбор)', { exact: true }),
  ).toBeVisible();
  await layouts(owner);
  await owner.getByRole('link', { name: 'Контакты', exact: true }).click();
  await owner.goBack();
  await expect(owner).toHaveURL(/\/employees$/);
  await expect(
    owner.getByRole('heading', { name: 'Управление своим кабинетом', exact: true }),
  ).toBeVisible();
  await owner.goForward();
  await expect(owner).toHaveURL(/\/contacts$/);
  await owner.goBack();
  const managerContext = await browser.newContext();
  const manager = await managerContext.newPage();
  await localLogin(manager, tenantA, 'manager');
  await expect(
    manager.getByText('Управление кабинетом недоступно для этой сессии.', { exact: true }),
  ).toBeVisible();
  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await localLogin(other, tenantB, 'b');
  await expect(other.getByRole('button', { name: 'Менеджер A', exact: true })).toHaveCount(0);
  await expect(other.getByRole('button', { name: 'Группа A', exact: true })).toHaveCount(0);
  await other.goto('/platform/workspaces');
  await expect(other.getByText('Вход администратора платформы', { exact: true })).toBeVisible();
  await expect(other.getByRole('button', { name: 'Создать кабинет', exact: true })).toHaveCount(0);
  await owner.getByRole('button', { name: 'Менеджер A', exact: true }).click();
  owner.once('dialog', (dialog) => dialog.accept());
  const member = owner.getByRole('form', { name: 'Изменить сотрудника', exact: true });
  await member.getByLabel('Доступ включён', { exact: true }).uncheck();
  await member.getByRole('button', { name: 'Сохранить сотрудника', exact: true }).click();
  await expect(
    owner.getByText('Сервер подтвердил изменение. Обновляем данные.', { exact: true }),
  ).toBeVisible();
  await manager.reload();
  await expect(
    manager.getByRole('form', { name: 'Вход в организацию', exact: true }),
  ).toBeVisible();
  await page.getByLabel('ID кабинета', { exact: true }).fill(tenantB);
  await page.getByRole('button', { name: 'Проверить состояние', exact: true }).click();
  await page.getByLabel('Подтверждаю изменение состояния этого кабинета', { exact: true }).check();
  await page.getByRole('button', { name: 'Приостановить кабинет', exact: true }).click();
  await expect(page.getByText('Кабинет B: Приостановлен', { exact: true })).toBeVisible();
  await page.getByLabel('Подтверждаю изменение состояния этого кабинета', { exact: true }).check();
  await page.getByRole('button', { name: 'Включить кабинет', exact: true }).click();
  await expect(page.getByText('Кабинет B: Активен', { exact: true })).toBeVisible();
  await page.screenshot({
    path: '/evidence/platform.png',
    fullPage: true,
    mask: [page.locator('input')],
  });
  await page.getByRole('button', { name: 'Выйти из платформы', exact: true }).click();
  await expect(page.getByText('Выход подтверждён сервером.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Создать кабинет', exact: true })).toHaveCount(0);
  await ownerContext.close();
  await managerContext.close();
  await otherContext.close();
});

import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { expect, type Page, type Locator } from '@playwright/test';
export const inputs = z
  .object({
    email: z.string(),
    password: z.string(),
    ownerPassword: z.string(),
    prefix: z.string(),
  })
  .parse(JSON.parse(readFileSync('/workspace/login-input.json', 'utf8')));
export async function platformLogin(page: Page): Promise<void> {
  page.on('pageerror', (error) => {
    writeFileSync(
      '/evidence/page-error.json',
      JSON.stringify({ name: error.name, randomUuidFailure: error.message.includes('randomUUID') }),
    );
  });
  await page.goto('/platform/workspaces');
  const crypto = await page.evaluate(() => ({
    randomUuid: typeof window.crypto.randomUUID,
    randomValues: typeof window.crypto.getRandomValues,
    secure: window.isSecureContext,
  }));
  writeFileSync('/evidence/crypto-capabilities.json', JSON.stringify(crypto));
  await expect(page.getByLabel('Email платформы', { exact: true })).toBeVisible();
  await page.getByLabel('Email платформы', { exact: true }).fill(inputs.email);
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Пароль платформы', { exact: true })).toBeFocused();
  await page.getByLabel('Пароль платформы', { exact: true }).fill(inputs.password);
  await page.getByLabel('Пароль платформы', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Создать кабинет', exact: true })).toBeVisible();
}
export async function provision(page: Page, name: 'A' | 'B'): Promise<string> {
  const form = page
    .locator('form')
    .filter({ has: page.getByText('Создать клиентский кабинет', { exact: true }) });
  await form.getByLabel('Название кабинета', { exact: true }).fill('Кабинет ' + name);
  await form
    .getByLabel('Email владельца', { exact: true })
    .fill(inputs.prefix + '-' + name.toLowerCase() + '@example.invalid');
  await form.getByLabel('Имя владельца', { exact: true }).fill('Владелец ' + name);
  await form.getByLabel('Временный пароль владельца', { exact: true }).fill(inputs.ownerPassword);
  if (name === 'A') return recoverProvision(page, form);
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/platform/workspaces') && r.request().method() === 'POST',
      { timeout: 15000 },
    ),
    form.getByRole('button', { name: 'Создать кабинет', exact: true }).click(),
  ]);
  expect(response.status()).toBe(201);
  const result = z
    .object({ tenantId: z.uuid(), state: z.literal('active') })
    .parse(await response.json());
  await expect(
    page.getByText('Кабинет: ' + result.tenantId + '; состояние: Активен', { exact: true }),
  ).toBeVisible();
  return result.tenantId;
}
export async function localLogin(
  page: Page,
  tenant: string,
  kind: 'a' | 'b' | 'manager',
): Promise<void> {
  await page.goto('/employees');
  await page.getByLabel('ID организации', { exact: true }).fill(tenant);
  await page
    .getByLabel('Email', { exact: true })
    .fill(inputs.prefix + '-' + kind + '@example.invalid');
  await page.getByLabel('Пароль', { exact: true }).fill(inputs.ownerPassword);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Выйти', exact: true })).toBeVisible();
}
export async function createGroup(page: Page): Promise<void> {
  const form = page.getByRole('form', { name: 'Создать группу', exact: true });
  await form.getByLabel('Название группы', { exact: true }).fill('Группа A');
  await form.getByRole('button', { name: 'Сохранить группу', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Группа A', exact: true })).toBeVisible();
}
export async function createManager(page: Page): Promise<void> {
  const form = page.getByRole('form', { name: 'Создать сотрудника', exact: true });
  await form.getByLabel('Email', { exact: true }).fill(inputs.prefix + '-manager@example.invalid');
  await form.getByLabel('Имя', { exact: true }).fill('Менеджер A');
  await form.getByLabel('Временный пароль', { exact: true }).fill(inputs.ownerPassword);
  await form.getByLabel('Группа A', { exact: true }).check();
  await form.getByLabel('Начальная политика отправки', { exact: true }).selectOption('selected');
  await form.getByRole('button', { name: 'Сохранить сотрудника', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Менеджер A', exact: true })).toBeVisible();
}
export async function createAccount(page: Page): Promise<void> {
  const sessionResponse = await page.request.get('/api/v1/auth/session');
  const session = z.object({ csrfToken: z.string() }).parse(await sessionResponse.json());
  const response = await page.request.post('/api/v1/provider-accounts', {
    headers: { Origin: 'http://mb4069-web:8080', 'X-CSRF-Token': session.csrfToken },
    data: { provider: 'telegram', name: 'Канал A' },
  });
  expect(response.status()).toBe(201);
  await page.getByRole('button', { name: 'Обновить данные', exact: true }).click();
  await expect(
    page
      .getByLabel('Канал кабинета', { exact: true })
      .getByRole('option', { name: 'Канал A', exact: true }),
  ).toHaveCount(1);
}
export async function layouts(page: Page): Promise<void> {
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({
      path: '/evidence/tenant-' + String(width) + '.png',
      fullPage: true,
      mask: [page.locator('input')],
    });
  }
}

async function recoverProvision(page: Page, form: Locator): Promise<string> {
  let committed = '';
  await page.route(
    '**/api/v1/platform/workspaces',
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      committed = z.object({ tenantId: z.uuid() }).parse(await response.json()).tenantId;
      await route.abort('failed');
    },
    { times: 1 },
  );
  await form.getByRole('button', { name: 'Создать кабинет', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Сверить исходное создание', exact: true }),
  ).toBeVisible();
  const [response] = await Promise.all([
    page.waitForResponse(
      (item) =>
        item.url().endsWith('/api/v1/platform/workspaces') && item.request().method() === 'POST',
      { timeout: 15000 },
    ),
    page.getByRole('button', { name: 'Сверить исходное создание', exact: true }).click(),
  ]);
  expect(response.status()).toBe(201);
  const result = z
    .object({ tenantId: z.uuid(), state: z.literal('active') })
    .parse(await response.json());
  expect(result.tenantId).toBe(committed);
  writeFileSync(
    '/evidence/provisioning-recovery.json',
    JSON.stringify({ sameTenant: result.tenantId === committed, tenantId: committed }),
  );
  await expect(
    page.getByText('Кабинет: ' + result.tenantId + '; состояние: Активен', { exact: true }),
  ).toBeVisible();
  return result.tenantId;
}

export async function saveAndReload(page: Page, button: Locator, suffix: string): Promise<void> {
  const [response] = await Promise.all([
    page.waitForResponse(
      (item) => item.url().endsWith(suffix) && item.request().method() === 'PUT',
      { timeout: 15000 },
    ),
    button.click(),
  ]);
  expect(response.status()).toBe(200);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Управление своим кабинетом', exact: true }),
  ).toBeVisible();
}

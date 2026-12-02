import { test as base, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import { readFileSync, realpathSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { ErrorCollector } from './messagebox-fixtures';

const caseSchema = z.strictObject({
  tenantId: z.uuid(),
  email: z.email(),
  password: z.string().min(12),
});
const inputSchema = z.strictObject({
  runId: z.string().regex(/^c068_[a-z0-9_]{1,32}$/),
  nonce: z.string().regex(/^[a-f0-9]{32}$/),
  cases: z.record(z.string(), caseSchema),
});
export type LoginCase = z.infer<typeof caseSchema>;
const failureAllowance = new WeakMap<Page, Map<string, number>>();
function runRoot(): string {
  const path = process.env['MB4_RUN_DIR'];
  if (!/^\.cache\/messagebox-v4\/MB4-068\/c068_[a-z0-9_]{1,32}$/.test(path ?? ''))
    throw new Error('Own browser run rejected');
  const root = resolve(path ?? '');
  if (realpathSync(root) !== root) throw new Error('Symlinked own run');
  return root;
}
export function browserOrigin(): string {
  const value = process.env['MB4_BASE_URL'];
  if (value !== 'http://web:8080') throw new Error('Own browser origin rejected');
  return value;
}
function input(): z.infer<typeof inputSchema> {
  const path = resolve(runRoot(), 'login-input.json');
  if (realpathSync(path) !== path) throw new Error('Symlinked login input');
  return inputSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}
export function loginCase(key: string): LoginCase {
  const entry = input().cases[key];
  if (!entry) throw new Error('Unknown owned case');
  return entry;
}
export function allowExpectedFailure(page: Page, path: string): void {
  if (!['/api/v1/auth/login', '/api/v1/auth/logout', '/api/v1/auth/session'].includes(path))
    throw new Error('Unexpected negative route');
  failureAllowance.get(page)?.set(browserOrigin() + path, 1);
}
function expectedConsole(page: Page, url: string, text: string): boolean {
  const allowed = failureAllowance.get(page);
  const remaining = allowed?.get(url) ?? 0;
  if (
    !remaining ||
    !/^Failed to load resource: (the server responded with a status of (401|403|404|503)|net::ERR_FAILED)/.test(
      text,
    )
  )
    return false;
  allowed?.set(url, remaining - 1);
  return true;
}
function sanitizeFailureDetails(info: TestInfo): void {
  for (const error of info.errors) {
    for (const field of Object.getOwnPropertyNames(error)) Reflect.deleteProperty(error, field);
    error.message = 'Auth failure details omitted before artifact serialization';
  }
}
export const test = base.extend({
  page: async ({ page }, providePage, info) => {
    const errors = new ErrorCollector();
    failureAllowance.set(page, new Map());
    page.on('console', (message) => {
      if (!expectedConsole(page, message.location().url, message.text()))
        errors.recordConsole(message.type());
    });
    page.on('pageerror', () => {
      errors.recordPage();
    });
    await page.route('**/*', async (route) => {
      if (new URL(route.request().url()).origin !== browserOrigin()) {
        await route.abort('blockedbyclient');
        return;
      }
      await route.continue();
    });
    try {
      await providePage(page);
    } finally {
      failureAllowance.delete(page);
      sanitizeFailureDetails(info);
      errors.assertClean();
    }
  },
});
export { expect };
export async function fillLogin(page: Page, key: string): Promise<LoginCase> {
  const entry = loginCase(key);
  await expect(page.getByRole('form', { name: 'Вход в организацию' })).toBeVisible();
  await page.getByLabel('ID организации', { exact: true }).fill(entry.tenantId);
  await page.getByLabel('Email', { exact: true }).fill(entry.email);
  await page.getByLabel('Пароль', { exact: true }).fill(entry.password);
  return entry;
}
export async function login(page: Page, key: string, path = '/messages'): Promise<LoginCase> {
  await page.goto(path);
  const entry = await fillLogin(page, key);
  const [response] = await Promise.all([
    page.waitForResponse((result) => result.url() === browserOrigin() + '/api/v1/auth/login'),
    page.getByRole('button', { name: 'Войти', exact: true }).click(),
  ]);
  expect(response.status()).toBe(200);
  await expect(page.getByText(entry.tenantId, { exact: true })).toBeVisible();
  return entry;
}
export async function logout(page: Page): Promise<void> {
  const [response] = await Promise.all([
    page.waitForResponse((result) => result.url() === browserOrigin() + '/api/v1/auth/logout'),
    page.getByRole('button', { name: 'Выйти', exact: true }).click(),
  ]);
  expect(response.status()).toBe(200);
  await expect(page.getByRole('form', { name: 'Вход в организацию' })).toBeVisible();
}
export async function fixtureAction(key: string, op: 'revoke' | 'suspend'): Promise<void> {
  const fixture = input();
  const root = runRoot();
  const ordinal = Date.now();
  const value = { runId: fixture.runId, nonce: fixture.nonce, ordinal, key, op };
  const temporary = resolve(root, 'control/request.tmp');
  writeFileSync(temporary, JSON.stringify(value), { mode: 0o600, flag: 'wx' });
  renameSync(temporary, resolve(root, 'control/request.json'));
  await expect
    .poll(
      () => {
        try {
          const result = z
            .strictObject({ ordinal: z.number(), ok: z.boolean() })
            .parse(JSON.parse(readFileSync(resolve(root, 'control/result.json'), 'utf8')));
          return result.ordinal === ordinal && result.ok;
        } catch {
          return false;
        }
      },
      { timeout: 10000 },
    )
    .toBe(true);
}
export async function negativeOrigin(page: Page, key: string): Promise<number> {
  const entry = loginCase(key);
  const baseUrl = browserOrigin();
  const bootstrap = await page.request.get(baseUrl + '/api/v1/auth/bootstrap', { maxRedirects: 0 });
  expect(bootstrap.status()).toBe(200);
  const body = z
    .strictObject({ state: z.literal('anonymous'), csrfToken: z.string() })
    .parse(await bootstrap.json());
  const response = await page.request.post(baseUrl + '/api/v1/auth/login', {
    maxRedirects: 0,
    headers: { Origin: 'http://wrong.example.invalid', 'X-CSRF-Token': body.csrfToken },
    data: entry,
  });
  return response.status();
}
export async function holdLogin(page: Page): Promise<{ release: () => void; held: () => boolean }> {
  const deferred = Promise.withResolvers<undefined>();
  let isHeld = false;
  await page.route('**/api/v1/auth/login', async (route: Route) => {
    if (new URL(route.request().url()).origin !== browserOrigin())
      throw new Error('Foreign login route');
    isHeld = true;
    await deferred.promise;
    await route.continue();
  });
  return {
    release: () => {
      deferred.resolve(undefined);
    },
    held: () => isHeld,
  };
}
export async function inaccessible(page: Page, entry: LoginCase): Promise<void> {
  await expect(page.getByText(entry.tenantId, { exact: true })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Выйти', exact: true })).not.toBeVisible();
}

export async function keyboardLogin(page: Page, key: string): Promise<LoginCase> {
  await page.goto('/messages');
  const entry = loginCase(key);
  const organization = page.getByLabel('ID организации', { exact: true });
  await expect(organization).toBeVisible();
  await organization.focus();
  await page.keyboard.insertText(entry.tenantId);
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Email', { exact: true })).toBeFocused();
  await page.keyboard.insertText(entry.email);
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Пароль', { exact: true })).toBeFocused();
  await page.keyboard.insertText(entry.password);
  const [response] = await Promise.all([
    page.waitForResponse((result) => result.url() === browserOrigin() + '/api/v1/auth/login'),
    page.keyboard.press('Enter'),
  ]);
  expect(response.status()).toBe(200);
  await expect(page.getByText(entry.tenantId, { exact: true })).toBeVisible();
  return entry;
}

export async function captureAuthenticatedLayouts(page: Page, info: TestInfo): Promise<void> {
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByLabel('Пароль', { exact: true })).not.toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    ).toBe(false);
    await info.attach('local-auth-layout-' + String(width), {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  }
}

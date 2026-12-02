import {
  test,
  expect,
  login,
  logout,
  loginCase,
  fillLogin,
  fixtureAction,
  negativeOrigin,
  holdLogin,
  inaccessible,
  browserOrigin,
  allowExpectedFailure,
  keyboardLogin,
  captureAuthenticatedLayouts,
} from './local-auth-browser-fixture';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('local-auth: real cookie restore login logout', async ({ page, context }) => {
  const entry = await login(page, 'real', '/messages/subject_1?filter=mine&channel=channel_1');
  const cookies = await context.cookies(browserOrigin() + '/api/v1/auth/session');
  const session = cookies.find((cookie) => cookie.name === 'mb_session');
  if (!session) throw new Error('Real HttpOnly session cookie absent');
  expect({
    path: session.path,
    httpOnly: session.httpOnly,
    sameSite: session.sameSite,
    secure: session.secure,
  }).toEqual({ path: '/api/v1', httpOnly: true, sameSite: 'Lax', secure: false });
  expect(session.domain).toBe('web');
  expect(cookies.some((cookie) => cookie.name === 'mb_auth_bootstrap')).toBe(false);
  expect(await page.evaluate(() => document.cookie.includes('mb_session='))).toBe(false);
  await page.reload();
  await expect(page.getByText(entry.tenantId, { exact: true })).toBeVisible();
  await expect(page).toHaveURL(
    browserOrigin() + '/messages/subject_1?filter=mine&channel=channel_1',
  );
  await logout(page);
  const closedCookies = await context.cookies(browserOrigin() + '/api/v1/auth/session');
  expect(
    closedCookies.some((cookie) => ['mb_session', 'mb_auth_bootstrap'].includes(cookie.name)),
  ).toBe(false);
  await page.reload();
  await inaccessible(page, entry);
});

test('local-auth: invalid password remains closed', async ({ page }) => {
  await page.goto('/messages');
  const entry = await fillLogin(page, 'invalid');
  await page.getByLabel('Пароль', { exact: true }).fill(entry.password + '-invalid');
  allowExpectedFailure(page, '/api/v1/auth/login');
  const [response] = await Promise.all([
    page.waitForResponse((item) => item.url() === browserOrigin() + '/api/v1/auth/login'),
    page.getByRole('button', { name: 'Войти', exact: true }).click(),
  ]);
  expect(response.status()).toBe(401);
  await expect(page.getByRole('form', { name: 'Вход в организацию' })).toBeVisible();
  await inaccessible(page, entry);
});

test('local-auth: wrong origin is rejected', async ({ page }) => {
  await page.goto('/messages');
  expect(await negativeOrigin(page, 'origin')).toBe(403);
  await page.reload();
  await inaccessible(page, loginCase('origin'));
});

test('local-auth: repeated submit sends one real login', async ({ page }) => {
  await page.goto('/messages');
  const entry = await fillLogin(page, 'double');
  const gate = await holdLogin(page);
  let posts = 0;
  page.on('request', (request) => {
    if (request.url() === browserOrigin() + '/api/v1/auth/login') posts += 1;
  });
  try {
    await page.getByLabel('Пароль', { exact: true }).press('Enter');
    await expect.poll(gate.held).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('[aria-busy="true"]')).toBeVisible();
    gate.release();
    await expect(page.getByText(entry.tenantId, { exact: true })).toBeVisible();
    expect(posts).toBe(1);
    await logout(page);
  } finally {
    gate.release();
  }
});

test('local-auth: controlled pending close compensates native login', async ({ page }) => {
  await page.goto('/messages');
  const entry = await fillLogin(page, 'pending');
  const gate = await holdLogin(page);
  try {
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect.poll(gate.held).toBe(true);
    await page.getByRole('button', { name: 'Отменить вход', exact: true }).click();
    await inaccessible(page, entry);
    gate.release();
    await expect(page.getByText('Выход подтверждён сервером.')).toBeVisible();
    await page.reload();
    await inaccessible(page, entry);
  } finally {
    gate.release();
  }
});

test('local-auth: controlled logout uncertainty hides before reload', async ({ page }) => {
  const entry = await login(page, 'timeout');
  allowExpectedFailure(page, '/api/v1/auth/logout');
  await page.route('**/api/v1/auth/logout', async (route) => {
    if (new URL(route.request().url()).origin !== browserOrigin())
      throw new Error('Foreign logout');
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'COMMAND_OUTCOME_UNKNOWN',
          message: 'Synthetic unavailable',
          correlationId: '00000000-0000-4000-8000-000000000001',
        },
      }),
    });
  });
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await inaccessible(page, entry);
  await expect(page.getByRole('button', { name: 'Проверить сессию', exact: true })).toBeVisible();
});

test('local-auth: native history canonicalization stays closed after logout', async ({ page }) => {
  const entry = await login(page, 'history', '/bad?return=https://wrong.example.invalid');
  await expect(page).toHaveURL(browserOrigin() + '/messages');
  await page.getByRole('link', { name: 'Контакты', exact: true }).click();
  await expect(page).toHaveURL(browserOrigin() + '/contacts');
  await page.goBack();
  await expect(page).toHaveURL(browserOrigin() + '/messages');
  await page.goForward();
  await expect(page).toHaveURL(browserOrigin() + '/contacts');
  await logout(page);
  await page.goBack();
  await inaccessible(page, entry);
});

for (const op of ['revoke', 'suspend']) {
  test('local-auth: real guarded ' + op + ' rejects restore', async ({ page }) => {
    const entry = await login(page, op);
    if (op !== 'revoke' && op !== 'suspend') throw new Error('Unsupported fixture action');
    await fixtureAction(op, op);
    allowExpectedFailure(page, '/api/v1/auth/session');
    const denial = page.waitForResponse(
      (result) => result.url() === browserOrigin() + '/api/v1/auth/session',
    );
    await page.reload();
    const status = (await denial).status();
    if (op === 'revoke') expect(status).toBe(401);
    else {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(500);
    }
    await inaccessible(page, entry);
    await expect(page.getByRole('form', { name: 'Вход в организацию' })).toBeVisible();
  });
}
for (const width of [320, 375, 768, 1024, 1440]) {
  test('local-auth: keyboard navigation at ' + String(width), async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    const entry = await keyboardLogin(page, 'v' + String(width));
    await info.attach('local-auth-layout-' + String(width), {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
    const button = page.getByRole('button', { name: 'Выйти', exact: true });
    await button.focus();
    await expect(button).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    ).toBe(false);
    await page.keyboard.press('Enter');
    await inaccessible(page, entry);
    await expect(page.getByRole('form', { name: 'Вход в организацию' })).toBeVisible();
  });
}

test('local-auth: fresh workspace login keeps only the new organization', async ({
  page,
}, info) => {
  const original = await login(page, 'real', '/messages/subject_a?filter=mine&channel=channel_a');
  await logout(page);
  const current = await login(page, 'history', '/accounts/account_b');
  expect(current.tenantId).not.toBe(original.tenantId);
  await expect(page.getByText(original.tenantId, { exact: true })).not.toBeVisible();
  await page.goBack();
  await expect(page.getByText(original.tenantId, { exact: true })).not.toBeVisible();
  await expect(page.getByText(current.tenantId, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(current.tenantId, { exact: true })).toBeVisible();
  await expect(page.getByText(original.tenantId, { exact: true })).not.toBeVisible();
  await captureAuthenticatedLayouts(page, info);
  await logout(page);
  await inaccessible(page, current);
  await inaccessible(page, original);
});

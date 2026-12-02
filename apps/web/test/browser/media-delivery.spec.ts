import { test as base, expect } from '@playwright/test';

// A deliberate 503 logs a browser resource error. Match it one-for-one against
// the explicitly marked synthetic response; all other console/page errors fail.
const test = base.extend({
  page: async ({ page, baseURL }, provide) => {
    const errors: string[] = [];
    let pageErrors = 0,
      expectedFailures = 0;
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', () => {
      pageErrors++;
    });
    page.on('response', (response) => {
      if (
        response.status() === 503 &&
        new URL(response.url()).pathname === '/synthetic-delivery' &&
        response.headers()['x-mb4-expected-failure'] === 'unavailable'
      )
        expectedFailures++;
    });
    await page.route('**/*', async (route) => {
      if (new URL(route.request().url()).origin !== baseURL) {
        await route.abort('blockedbyclient');
        return;
      }
      await route.continue();
    });
    await provide(page);
    expect(pageErrors).toBe(0);
    expect(expectedFailures).toBeLessThanOrEqual(1);
    expect(errors).toHaveLength(expectedFailures);
    for (const error of errors) expect(error).toMatch(/Failed to load resource:.*503/u);
  },
});

test.use({ trace: 'on' });

for (const retired of ['switch', 'logout', 'revoke', 'navigation', 'unmount']) {
  test(
    'discards delayed Blob after ' + retired + ' even when transport ignores abort',
    async ({ page }) => {
      let release: (() => void) | undefined;
      await page.route('**/synthetic-delivery', async (route) => {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        await route.fulfill({
          status: 200,
          contentType: 'application/octet-stream',
          body: 'synthetic',
        });
      });
      await page.goto('/test/browser/media-delivery-harness.html');
      await page.locator('#ignore').check();
      await page.locator('#load').click();
      await expect(page.locator('#state')).toHaveText('loading');
      await expect.poll(() => Boolean(release)).toBe(true);
      await page.locator('#' + retired).click();
      release?.();
      await expect(page.locator('#state')).toHaveText('retired');
      await expect(page.locator('#created')).toHaveText('0');
      await expect(page.locator('#aborted')).toHaveText('1');
    },
  );
}
test('owns Blob URLs and stops players on logout revoke navigation and unmount', async ({
  page,
}) => {
  await page.route('**/synthetic-delivery', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/octet-stream',
      body: 'synthetic',
    });
  });
  await page.goto('/test/browser/media-delivery-harness.html');
  await page.locator('#kind').selectOption('video/webm');
  await page.locator('#load').click();
  await expect(page.locator('#state')).toHaveText('available');
  expect(
    await page
      .locator('video')
      .evaluate((element) => element instanceof HTMLVideoElement && element.autoplay),
  ).toBe(false);
  await page.locator('#logout').click();
  await expect(page.locator('#revoked')).toHaveText('1');
  await expect(page.locator('video')).toHaveCount(0);
  await page.locator('#load').click();
  await expect(page.locator('#created')).toHaveText('2');
  await page.locator('#revoke').click();
  await expect(page.locator('#revoked')).toHaveText('2');
  await page.locator('#load').click();
  await expect(page.locator('#created')).toHaveText('3');
  await page.locator('#navigation').click();
  await expect(page.locator('#revoked')).toHaveText('3');
  await page.locator('#load').click();
  await expect(page.locator('#created')).toHaveText('4');
  await page.locator('#unmount').click();
  await expect(page.locator('#revoked')).toHaveText('4');
  await page.screenshot({ path: test.info().outputPath('lifecycle.png') });
});
test('keeps motion disabled and bounded sticker fallback distinct from unavailable', async ({
  page,
}) => {
  await page.route('**/synthetic-delivery', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/octet-stream',
      body: 'synthetic',
    });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/test/browser/media-delivery-harness.html');
  await page.locator('#kind').selectOption('video/webm');
  await page.locator('#load').click();
  await expect(page.locator('video')).toHaveCount(1);
  expect(
    await page
      .locator('video')
      .evaluate((element) => element instanceof HTMLVideoElement && element.paused),
  ).toBe(true);
  await page.locator('#viewer').evaluate((element) => {
    if (element instanceof HTMLElement) element.hidden = true;
  });
  expect(
    await page
      .locator('video')
      .evaluate((element) => element instanceof HTMLVideoElement && element.paused),
  ).toBe(true);
  await page.locator('#kind').selectOption('application/x-tgsticker');
  await page.locator('#load').click();
  await expect(page.locator('#state')).toHaveText('unsupported:static-fallback');
  await page.route('**/synthetic-delivery', async (route) => {
    await route.fulfill({
      status: 503,
      headers: { 'x-mb4-expected-failure': 'unavailable' },
      body: 'unavailable',
    });
  });
  await page.locator('#load').click();
  await expect(page.locator('#state')).toHaveText('unavailable');
});

for (const mime of ['application/x-tgsticker', 'application/x-was']) {
  test('bounded static fallback for ' + mime, async ({ page }) => {
    await page.route('**/synthetic-delivery', async (route) => {
      await route.fulfill({ status: 200, body: Buffer.alloc(1048577, 1) });
    });
    await page.goto('/test/browser/media-delivery-harness.html');
    await page.locator('#kind').selectOption(mime);
    await page.locator('#load').click();
    await expect(page.locator('#state')).toHaveText('unsupported:bounded');
    await expect(page.locator('#created')).toHaveText('0');
    await page.route('**/synthetic-delivery', async (route) => {
      await route.fulfill({ status: 200, body: 'synthetic' });
    });
    await page.locator('#load').click();
    await expect(page.locator('#state')).toHaveText('unsupported:static-fallback');
    await expect(page.locator('#created')).toHaveText('0');
  });
}
for (const mime of ['image/png', 'audio/ogg', 'application/pdf']) {
  test('renders and retires ' + mime, async ({ page }) => {
    const dataUrl = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      return canvas.toDataURL('image/png');
    });
    const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    await page.route('**/synthetic-delivery', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: mime,
        body: mime === 'image/png' ? bytes : 'synthetic',
      });
    });
    await page.goto('/test/browser/media-delivery-harness.html');
    await page.locator('#kind').selectOption(mime);
    await page.locator('#load').click();
    await expect(page.locator('#state')).toHaveText('available');
    if (mime === 'image/png')
      await expect
        .poll(() =>
          page
            .locator('img')
            .evaluate((element) =>
              element instanceof HTMLImageElement ? element.naturalWidth : 0,
            ),
        )
        .toBe(1);
    if (mime === 'audio/ogg')
      expect(
        await page
          .locator('audio')
          .evaluate((element) => element instanceof HTMLAudioElement && element.autoplay),
      ).toBe(false);
    if (mime === 'application/pdf')
      await expect(page.locator('#viewer a')).toHaveAttribute('download', 'synthetic-media');
    await page.locator('#logout').click();
    await expect(page.locator('#viewer')).toBeEmpty();
    await expect(page.locator('#revoked')).toHaveText('1');
  });
}

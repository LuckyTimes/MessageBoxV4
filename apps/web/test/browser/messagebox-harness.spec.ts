import { createHash } from 'node:crypto';
import { test, expect, createTransportFixture, ErrorCollector } from './messagebox-fixtures';

if (!process.env['MB4_FIXTURE_MODE'] && process.env['MB4_BASE_URL'] === 'http://web:8080') {
  test('preserves a selected deep link through reload and history', async ({ page }) => {
    await page.goto('/messages/synthetic-dialog?filter=mine&channel=telegram');
    await expect(page).toHaveURL(/\/messages\/synthetic-dialog\?filter=mine&channel=telegram$/);
    await page.reload();
    await expect(page).toHaveURL(/\/messages\/synthetic-dialog\?filter=mine&channel=telegram$/);
    await page.getByRole('link', { name: 'Контакты' }).click();
    await page.goBack();
    await expect(page).toHaveURL(/\/messages\/synthetic-dialog\?filter=mine&channel=telegram$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/contacts$/);
  });

  test('serves HTML routes but keeps API and missing assets out of SPA fallback', async ({
    request,
  }) => {
    const deep = await request.get('/messages/synthetic-dialog');
    expect(deep.status()).toBe(200);
    expect(deep.headers()['content-type']).toContain('text/html');
    const asset = await request.get('/assets/messagebox-does-not-exist.js');
    expect(asset.status()).toBe(404);
    const api = await request.get('/api/unknown-synthetic-route');
    expect(api.status()).toBe(404);
    expect(api.headers()['content-type']).toContain('application/json');
  });
}

if (!process.env['MB4_FIXTURE_MODE'] && process.env['MB4_BASE_URL'] === 'http://web-dev:5173') {
  test('separates actual provider caches and blocks late aborted context publication', async ({
    page,
  }) => {
    await page.goto('/test/browser/context-harness.html');
    await expect(page.locator('#active')).toHaveText('closed');
    await page.locator('#a').click();
    await expect(page.locator('#active')).toHaveText('A');
    await page.locator('#start').click();
    await expect(page.locator('#result')).toHaveText('pending');
    await page.locator('#b').click();
    await expect(page.locator('#active')).toHaveText('B');
    await page.locator('#release').click();
    await expect(page.locator('#result')).toHaveText('cancelled');
    await expect(page.locator('#active')).toHaveText('B');
    await page.locator('#retire').click();
    await expect(page.locator('#active')).toHaveText('closed');
  });
}

if (process.env['MB4_FIXTURE_MODE'] === 'mb4-fixture-inputs-v1') {
  const input = {
    runId: process.env['MB4_FIXTURE_RUN_ID'],
    seed: process.env['MESSAGEBOX_REALTIME_SEED'],
    clockOrigin: process.env['MB4_FIXTURE_CLOCK'],
  };
  test.describe('synthetic transport fixture inputs', () => {
    test('rejects missing and wrong seed before fixture creation', () => {
      expect(() => createTransportFixture({ ...input, seed: undefined })).toThrow();
      expect(() => createTransportFixture({ ...input, seed: 'wrong' })).toThrow();
      expect(() => createTransportFixture({ ...input, clockOrigin: 'wrong' })).toThrow();
      const fixture = createTransportFixture(input);
      expect(fixture.snapshot().generation).toBe(0);
      fixture.dispose();
    });
    test('isolates deterministic clocks and stale generation handles', () => {
      const first = createTransportFixture(input);
      const second = createTransportFixture({ ...input, runId: 'independent-fixture' });
      try {
        const stale = first.holdInvalidation({ tenant: 'A', key: 'same' });
        expect(() => second.releaseInvalidation(stale)).toThrow('foreign fixture handle');
        first.advance(1000);
        expect(first.snapshot().instantMs - second.snapshot().instantMs).toBe(1000);
        first.reset();
        expect(() => first.releaseInvalidation(stale)).toThrow('Stale');
        const current = first.holdInvalidation({ tenant: 'A', key: 'same' });
        expect(first.releaseInvalidation(current)).toEqual({
          tenant: 'A',
          key: 'same',
          generation: 1,
          ordinal: 1,
        });
        first.dispose();
        expect(() => {
          first.advance(1);
        }).toThrow('disposed');
        expect(second.snapshot().closed).toBe(false);
      } finally {
        first.dispose();
        second.dispose();
      }
    });
    test('provides exact browser File bytes with owned resource cleanup', async ({
      page,
    }, testInfo) => {
      const fixture = createTransportFixture(input);
      try {
        const media = fixture.media();
        await page.setContent(
          '<label>Synthetic media<input type="file"></label><p>Harness input only</p>',
        );
        await page.locator('input').setInputFiles({
          name: media.name,
          mimeType: media.mimeType,
          buffer: Buffer.from(media.bytes),
        });
        const actual = await page.locator('input').evaluate(async (element) => {
          if (!(element instanceof HTMLInputElement)) throw new Error('Missing file input');
          const file = element.files?.item(0);
          if (!file) throw new Error('Missing synthetic media');
          const url = URL.createObjectURL(file);
          try {
            return {
              name: file.name,
              type: file.type,
              bytes: [...new Uint8Array(await file.arrayBuffer())],
            };
          } finally {
            URL.revokeObjectURL(url);
          }
        });
        expect(actual.name).toBe(media.name);
        expect(actual.type).toBe(media.mimeType);
        expect(createHash('sha256').update(Uint8Array.from(actual.bytes)).digest('hex')).toBe(
          media.sha256,
        );
        expect(actual.bytes).toHaveLength(65536);
        const record = {
          identity: media.identity,
          sha256: media.sha256,
          length: media.bytes.length,
        };
        await testInfo.attach('fixture-media', {
          body: JSON.stringify(record),
          contentType: 'application/json',
        });
        await page.screenshot({ path: testInfo.outputPath('synthetic-media.png') });
      } finally {
        fixture.dispose();
      }
    });
    test('classifies console and page errors without exposing raw messages', () => {
      const consoleErrors = new ErrorCollector();
      consoleErrors.recordConsole('error');
      expect(() => {
        consoleErrors.assertClean();
      }).toThrow('console=1, page=0');
      const pageErrors = new ErrorCollector();
      pageErrors.recordPage();
      expect(() => {
        pageErrors.assertClean();
      }).toThrow('console=0, page=1');
      const clean = new ErrorCollector();
      clean.recordConsole('warning');
      expect(clean.summary()).toEqual({ consoleErrors: 0, pageErrors: 0 });
      expect(() => {
        clean.assertClean();
      }).not.toThrow();
    });
  });
}

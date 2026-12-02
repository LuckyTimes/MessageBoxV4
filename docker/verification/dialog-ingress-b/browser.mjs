import { createHash, X509Certificate } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const webRequire = createRequire('/workspace/apps/web/package.json');
const require = createRequire(webRequire.resolve('@playwright/test'));
const { chromium } = require('playwright');
const playwrightRequire = createRequire(require.resolve('playwright'));
assert.equal(playwrightRequire('playwright-core/package.json').version, '1.64.1');

export async function inChromium(run) {
  const browser = await chromium.connect('ws://browser:9222/browser', { timeout: 10000 });
  try {
    assert.equal(browser.version(), '156.0.8078.80');
    const context = await browser.newContext();
    context.setDefaultTimeout(6000);
    context.setDefaultNavigationTimeout(6000);
    try {
      return await run(context, browser.version());
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[2] === 'serve') await serve();

async function serve() {
  const cert = new X509Certificate(await readFile('/tls/fixture.crt'));
  const spki = createHash('sha256')
    .update(cert.publicKey.export({ type: 'spki', format: 'der' }))
    .digest('base64');

  try {
    await chromium.launchServer({
      host: '0.0.0.0',
      port: 9222,
      wsPath: '/browser',
      executablePath: chromium.executablePath(),
      headless: true,
      chromiumSandbox: true,
      args: ['--test-third-party-cookie-phaseout', '--ignore-certificate-errors-spki-list=' + spki],
    });
    process.stdout.write('Chromium ready\n');
  } catch {
    process.stderr.write('Chromium startup failed\n');
    process.exitCode = 1;
  }
}

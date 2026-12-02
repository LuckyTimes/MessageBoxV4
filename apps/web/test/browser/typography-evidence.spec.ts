import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import type { Page, TestInfo } from '@playwright/test';
import { z } from 'zod';
import { test, expect } from './messagebox-fixtures';

const fonts = [
  ['cyrillic-ext', 'Ѡ', '268f03691b3d06e57abcf20f9277e314ea8784298983aab5b40c1b91965027e1'],
  ['cyrillic', 'Ж', '68e5e01d6265bd68967746d4f5a9d18d0e6cbb5d15583c7082d6384ab1229b27'],
  ['math', '\u0302', 'c74952a8c0c8c558c4f879f83773cf529d11350609f7073f5b2c5999dec46041'],
  ['symbols', '←', '2ec2d45d2ec0770e2c18cba2dba5126cf2dcff181d23ad192e9fffeb4af4b0b6'],
  ['vietnamese', 'Ắ', 'd852d4d094a3a46d701d16245deb7ca83b16b5bd69e20aa0aba089392ad69474'],
  ['latin-ext', 'Ā', '14e7d3079b75860e2ab50efc6c318c398fdb46ede9b56e625f12ae70a3c5d9a4'],
  ['latin', 'A', '052df74533250c2e0ca0c4bdd32de594e107d99c1648e63820ef9c6142067828'],
] as const;
const themes = ['warm-light-v2', 'gray', 'contrast'] as const;
const widths = [375, 1440] as const;
const platformSchema = z.object({
  fonts: z.array(
    z.object({
      familyName: z.string(),
      postScriptName: z.string(),
      isCustomFont: z.boolean(),
      glyphCount: z.number(),
    }),
  ),
});

async function record(info: TestInfo, name: string, value: object): Promise<void> {
  await writeFile(info.outputPath(name + '.json'), JSON.stringify(value, null, 2) + '\n');
}

function observedModule(source: string, name: string): string {
  const pattern = new RegExp('["\u0027]([^"\u0027]*' + name + '\\.js(?:\\?[^"\u0027]*)?)["\u0027]');
  const value = pattern.exec(source)?.[1];
  if (!value?.startsWith('/') || value.startsWith('//'))
    throw new Error('Expected same-origin module');
  return value;
}

async function renderedFonts(page: Page): Promise<z.infer<typeof platformSchema>> {
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const document = z
    .object({ root: z.object({ nodeId: z.number() }) })
    .parse(await session.send('DOM.getDocument', { depth: 0 }));
  const node = z
    .object({ nodeId: z.number() })
    .parse(
      await session.send('DOM.querySelector', {
        nodeId: document.root.nodeId,
        selector: '#font-glyphs',
      }),
    );
  const result = platformSchema.parse(
    await session.send('CSS.getPlatformFontsForNode', { nodeId: node.nodeId }),
  );
  await session.detach();
  expect(
    result.fonts.some(
      (font) => font.isCustomFont && font.familyName === 'Onest' && font.glyphCount > 10,
    ),
  ).toBe(true);
  return result;
}

async function glyphParagraph(page: Page): Promise<void> {
  await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) throw new Error('Missing synthetic main');
    const paragraph = document.createElement('p');
    paragraph.id = 'font-glyphs';
    paragraph.textContent =
      'Привет, мир! ABC abc 0123456789 — длинное русское название и English label.';
    paragraph.style.overflowWrap = 'anywhere';
    paragraph.style.fontSize = '16px';
    main.append(paragraph);
  });
}

async function loadNormalText(page: Page): Promise<readonly object[]> {
  return page.evaluate(async () => {
    const regular = await document.fonts.load('400 16px "Onest Variable"', 'Привет ABC');
    const bold = await document.fonts.load('700 16px "Onest Variable"', 'Привет ABC');
    await document.fonts.ready;
    return [...regular, ...bold].map((font) => ({
      family: font.family,
      weight: font.weight,
      style: font.style,
      display: font.display,
      status: font.status,
    }));
  });
}

async function dialogFixture(page: Page): Promise<void> {
  const themeSource = await page.request.get('/src/app/theme/ThemeProvider.tsx');
  const mainSource = await page.request.get('/src/main.tsx');
  const reactUrl = observedModule(await themeSource.text(), 'react');
  const clientUrl = observedModule(await mainSource.text(), 'react-dom_client');
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'font-dialog-fixture';
    Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: '100', overflow: 'auto' });
    document.body.append(host);
  });
  await page.addScriptTag({
    type: 'module',
    content: [
      'import * as reactModule from ' + JSON.stringify(reactUrl) + ';',
      'import * as clientModule from ' + JSON.stringify(clientUrl) + ';',
      "import { ThemeProvider } from '/src/app/theme/ThemeProvider.tsx';",
      "import { Shell } from '/src/app/Shell.tsx';",
      "import { Button, Dialog } from '/src/shared/ui/index.ts';",
      'const React=reactModule.default??reactModule, client=clientModule.default??clientModule;',
      'function Fixture(){const[open,setOpen]=React.useState(false);return React.createElement(ThemeProvider,{mode:"dialog"},',
      'React.createElement(Shell,{navigation:React.createElement("nav",{"aria-label":"Диалог"},React.createElement("a",{href:"#font-glyphs"},"Данные диалога"))},',
      'React.createElement("p",{id:"font-glyphs"},"Привет, мир! ABC abc 0123456789 — длинное русское название и English label."),',
      'React.createElement(Button,{onClick:()=>setOpen(true)},"Открыть диалог проверки шрифта"),',
      'React.createElement(Dialog,{open,busy:false,title:"Длинный русский заголовок диалога",onClose:()=>setOpen(false)},',
      'React.createElement("p",null,"Проверка читаемого текста Onest и доступного закрытия."))));}',
      'client.createRoot(document.getElementById("font-dialog-fixture")).render(React.createElement(Fixture));',
    ].join('\n'),
  });
}

for (const [subset, sample, sha256] of fonts) {
  test(
    'serves and loads the original Onest ' + subset + ' payload',
    async ({ page, request }, info) => {
      const filename = 'onest-' + subset + '-wght-normal.woff2';
      const response = await request.get('/fonts/' + filename);
      expect(response.ok()).toBe(true);
      expect(
        createHash('sha256')
          .update(await response.body())
          .digest('hex'),
      ).toBe(sha256);
      const fetched = page.waitForResponse(
        (item) => new URL(item.url()).pathname === '/fonts/' + filename,
      );
      await page.goto('/messages');
      const faces = await page.evaluate(async (text) => {
        const matches = await document.fonts.load('400 16px "Onest Variable"', text);
        await document.fonts.ready;
        return matches.map((font) => ({
          family: font.family.replaceAll('"', '').replaceAll("'", ''),
          weight: font.weight,
          style: font.style,
          display: font.display,
          status: font.status,
          unicodeRange: font.unicodeRange,
        }));
      }, sample);
      expect(faces.length).toBeGreaterThan(0);
      expect(
        faces.every(
          (font) =>
            font.family === 'Onest Variable' &&
            font.status === 'loaded' &&
            font.weight === '100 900' &&
            font.style === 'normal' &&
            font.display === 'swap',
        ),
      ).toBe(true);
      const browserResponse = await fetched;
      expect(browserResponse.ok()).toBe(true);
      expect(
        createHash('sha256')
          .update(await browserResponse.body())
          .digest('hex'),
      ).toBe(sha256);
      await record(info, 'font-' + subset, { subset, sample, sha256, faces });
    },
  );
}

test('serves the full admitted OFL notice with the original attribution', async ({ request }) => {
  const response = await request.get('/fonts/OFL.txt');
  expect(response.ok()).toBe(true);
  expect(
    createHash('sha256')
      .update(await response.body())
      .digest('hex'),
  ).toBe('a2a09da98a3d0d1ec79fc2d6deeac748b20a8153e26699552e7b59b5a40b63a3');
  expect(await response.text()).toContain('Copyright 2021 The Onest Project Authors');
});

for (const width of widths) {
  for (const theme of themes) {
    test(
      'renders Onest cabinet text and usable controls at ' + String(width) + 'px in ' + theme,
      async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/messages');
        await page.getByLabel('Тема', { exact: true }).selectOption(theme);
        const loaded = await loadNormalText(page);
        await glyphParagraph(page);
        const platform = await renderedFonts(page);
        await expect(page.locator('[data-mb-theme]')).toHaveCSS('font-family', /Onest Variable/);
        await expect(page.getByRole('link', { name: 'Сотрудники', exact: true })).toBeVisible();
        const themeControl = page.getByLabel('Тема', { exact: true });
        const accentControl = page.getByLabel('Акцент', { exact: true });
        await expect(themeControl).toBeVisible();
        await expect(accentControl).toBeVisible();
        const geometry = await page.locator('select').evaluateAll((nodes) =>
          nodes.map((node) => {
            const rect = node.getBoundingClientRect();
            return { width: rect.width, height: rect.height, left: rect.left, right: rect.right };
          }),
        );
        expect(
          geometry.every(
            (item) =>
              item.width > 0 &&
              item.height >= 32 &&
              item.height < 80 &&
              item.left >= 0 &&
              item.right <= width,
          ),
        ).toBe(true);
        await themeControl.focus();
        await expect(themeControl).toBeFocused();
        await expect(themeControl).not.toHaveCSS('outline-style', 'none');
        await page.getByLabel('Акцент', { exact: true }).selectOption('cobalt');
        await expect(page.locator('#font-glyphs')).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        await record(info, 'cabinet-font-evidence', { width, theme, loaded, platform, geometry });
        await page.screenshot({
          path: info.outputPath('cabinet-' + theme + '-' + String(width) + '.png'),
          fullPage: true,
        });
      },
    );
  }

  test(
    'keeps fixed dialog typography and modal focus reachable at ' + String(width) + 'px',
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/messages');
      await page.getByLabel('Тема', { exact: true }).selectOption('gray');
      await dialogFixture(page);
      const fixture = page.locator('#font-dialog-fixture');
      await expect(fixture.locator('[data-mb-theme]')).toHaveAttribute(
        'data-mb-theme',
        'warm-light-v2',
      );
      await expect(fixture.locator('[data-mb-accent]')).toHaveAttribute('data-mb-accent', 'pine');
      await expect(fixture.getByLabel('Тема', { exact: true })).toHaveCount(0);
      const loaded = await loadNormalText(page);
      const platform = await renderedFonts(page);
      const opener = fixture.getByRole('button', {
        name: 'Открыть диалог проверки шрифта',
        exact: true,
      });
      await expect(opener).toBeVisible();
      const bounds = await opener.boundingBox();
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      await opener.click();
      const dialog = fixture.getByRole('dialog', { name: 'Длинный русский заголовок диалога' });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
      await expect(dialog).not.toBeVisible();
      await expect(opener).toBeFocused();
      expect(await fixture.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
      await record(info, 'dialog-font-evidence', {
        width,
        loaded,
        platform,
        bounds,
        actualIntegration: false,
      });
      await page.screenshot({
        path: info.outputPath('dialog-' + String(width) + '.png'),
        fullPage: true,
      });
    },
  );
}

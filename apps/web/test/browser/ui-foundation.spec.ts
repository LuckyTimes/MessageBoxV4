import {
  paletteCases,
  themeCases,
  contrastRatio,
  checkAppearanceGeometry,
} from './palette-evidence';
import { test, expect } from './messagebox-fixtures';

function observedModule(source: string, packageName: string): string {
  const pattern = new RegExp(
    '["\u0027]([^"\u0027]*' + packageName + '\\.js(?:\\?[^"\u0027]*)?)["\u0027]',
  );
  const value = pattern.exec(source)?.[1];
  if (!value?.startsWith('/') || value.startsWith('//'))
    throw new Error('Expected observed same-origin module: ' + packageName);
  return value;
}

test('native modal contains focus, respects busy and restores the opener', async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const main = await request.get('/src/main.tsx');
  const theme = await request.get('/src/app/theme/ThemeProvider.tsx');
  expect(main.ok()).toBe(true);
  expect(theme.ok()).toBe(true);
  const clientUrl = observedModule(await main.text(), 'react-dom_client');
  const reactUrl = observedModule(await theme.text(), 'react');
  await page.goto('/messages');
  await page.evaluate(() => {
    const fixture = document.createElement('div');
    fixture.id = 'fixture';
    document.body.append(fixture);
  });
  await page.addScriptTag({
    type: 'module',
    content: `
    import * as reactModule from ${JSON.stringify(reactUrl)};
    import * as clientModule from ${JSON.stringify(clientUrl)};
    import { Dialog } from '/src/shared/ui/Dialog.tsx';
    import { LoadingIndicator } from '/src/shared/ui/LoadingIndicator.tsx';
    import '/src/app/styles/tokens.css';
    const React = reactModule.default ?? reactModule;
    const client = clientModule.default ?? clientModule;
    function Fixture() {
      const [open,setOpen] = React.useState(false);
      const [busy,setBusy] = React.useState(false);
      return React.createElement(React.Fragment,null,
        React.createElement('button',{id:'opener',onClick:()=>setOpen(true)},'Открыть'),
        React.createElement('button',{id:'outside'},'Вне диалога'),
        React.createElement(LoadingIndicator,{label:'Проверка загрузки'}),
        React.createElement(Dialog,{open,busy,title:'Подтверждение',onClose:()=>setOpen(false)},
          React.createElement('label',null,'Название',React.createElement('input',{id:'name'})),
          React.createElement('label',null,'Операция выполняется',React.createElement('input',{type:'checkbox',checked:busy,onChange:(event)=>setBusy(event.target.checked)}))
        ));
    }
    client.createRoot(document.getElementById('fixture')).render(React.createElement(Fixture));
  `,
  });
  const animation = await page
    .getByRole('status', { name: 'Проверка загрузки' })
    .locator('span')
    .evaluate((element) => getComputedStyle(element).animationName);
  expect(animation).toBe('none');
  await page.getByRole('button', { name: 'Открыть', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Подтверждение' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('checkbox')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeFocused();
  await dialog.getByRole('checkbox').check();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeDisabled();
  await dialog.getByRole('checkbox').uncheck();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Открыть', exact: true })).toBeFocused();
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(
    'keeps navigation and appearance controls reachable at ' + String(width) + 'px',
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/messages');
      await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Сотрудники', exact: true })).toBeVisible();
      await expect(page.getByLabel('Тема', { exact: true })).toBeVisible();
      await expect(page.getByLabel('Акцент', { exact: true })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
      await checkAppearanceGeometry(page, info, width);
    },
  );
}

test('preserves the selected appearance in memory when browser storage denies access', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Storage.prototype, 'getItem', {
      configurable: true,
      value: () => {
        throw new Error('synthetic storage denied');
      },
    });
    Object.defineProperty(Storage.prototype, 'setItem', {
      configurable: true,
      value: () => {
        throw new Error('synthetic storage denied');
      },
    });
  });
  await page.goto('/messages');
  await page.getByLabel('Тема', { exact: true }).selectOption('contrast');
  await page.getByLabel('Акцент', { exact: true }).selectOption('cobalt');
  await expect(page.locator('[data-mb-theme]')).toHaveAttribute('data-mb-theme', 'contrast');
  await expect(page.locator('[data-mb-accent]')).toHaveAttribute('data-mb-accent', 'cobalt');
  await page.getByRole('link', { name: 'Контакты', exact: true }).click();
  await expect(page.getByLabel('Тема', { exact: true })).toHaveValue('contrast');
});

test('keeps dialog iframe appearance fixed without cabinet storage access', async ({
  page,
  request,
}) => {
  const themeSource = await request.get('/src/app/theme/ThemeProvider.tsx');
  const mainSource = await request.get('/src/main.tsx');
  const reactUrl = observedModule(await themeSource.text(), 'react');
  const clientUrl = observedModule(await mainSource.text(), 'react-dom_client');
  await page.goto('/messages');
  const attached = page.waitForEvent('frameattached');
  await page.evaluate(() => {
    const frame = document.createElement('iframe');
    frame.title = 'Диалог';
    frame.src = '/messages';
    document.body.append(frame);
  });
  const frame = await attached;
  await frame.waitForURL('**/messages');
  await frame.waitForLoadState();
  await frame.addScriptTag({
    type: 'module',
    content: `
    import * as reactModule from ${JSON.stringify(reactUrl)};
    import * as clientModule from ${JSON.stringify(clientUrl)};
    import { ThemeProvider, useTheme } from '/src/app/theme/ThemeProvider.tsx';
    const React=reactModule.default??reactModule,client=clientModule.default??clientModule;
    const target=document.createElement('div');target.id='fixed-dialog-fixture';target.dataset.storageCalls='0';document.body.append(target);
    const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
    Storage.prototype.getItem=function(...args){target.dataset.storageCalls=String(Number(target.dataset.storageCalls)+1);return read.apply(this,args);};
    Storage.prototype.setItem=function(...args){target.dataset.storageCalls=String(Number(target.dataset.storageCalls)+1);return write.apply(this,args);};
    function Probe(){const state=useTheme();return React.createElement('button',{onClick:()=>state.change({theme:'contrast',accent:'cobalt'})},'Попробовать сменить');}
    client.createRoot(target).render(React.createElement(ThemeProvider,{mode:'dialog'},React.createElement(Probe)));
  `,
  });
  const fixture = frame.locator('#fixed-dialog-fixture');
  await fixture.getByRole('button', { name: 'Попробовать сменить' }).click();
  await expect(fixture.locator('[data-mb-theme]')).toHaveAttribute(
    'data-mb-theme',
    'warm-light-v2',
  );
  await expect(fixture.locator('[data-mb-accent]')).toHaveAttribute('data-mb-accent', 'pine');
  await expect(fixture).toHaveAttribute('data-storage-calls', '0');
});

for (const [themeName, expectedBackground, tone] of themeCases) {
  for (const palette of paletteCases) {
    test(
      'renders accessible replacement palette ' + themeName + '/' + palette[0],
      async ({ page, request }, info) => {
        await page.goto('/messages');
        await page.getByLabel('Тема', { exact: true }).selectOption(themeName);
        await page.getByLabel('Акцент', { exact: true }).selectOption(palette[0]);
        const root = page.locator('[data-mb-theme]');
        expect(
          await root.evaluate((element) =>
            getComputedStyle(element).getPropertyValue('--mb-bg').trim().toUpperCase(),
          ),
        ).toBe(expectedBackground);
        expect(
          await root.evaluate((element) =>
            getComputedStyle(element).getPropertyValue('--mb-accent').trim().toUpperCase(),
          ),
        ).toBe(palette[tone]);
        const reactUrl = observedModule(
          await (await request.get('/src/app/theme/ThemeProvider.tsx')).text(),
          'react',
        );
        const clientUrl = observedModule(
          await (await request.get('/src/main.tsx')).text(),
          'react-dom_client',
        );
        await page.addScriptTag({
          type: 'module',
          content: [
            'import * as reactModule from ' + JSON.stringify(reactUrl) + ';',
            'import * as clientModule from ' + JSON.stringify(clientUrl) + ';',
            'import { Button } from "/src/shared/ui/Button.tsx";',
            'import { Field } from "/src/shared/ui/Field.tsx";',
            'const React=reactModule.default??reactModule,client=clientModule.default??clientModule;',
            'const target=document.createElement("div");target.id="palette-probe";document.querySelector("[data-mb-theme]").append(target);',
            'client.createRoot(target).render(React.createElement(React.Fragment,null,',
            '...["primary","secondary","danger"].map(variant=>React.createElement(Button,{key:variant,variant},variant)),',
            'React.createElement(Field,{label:"Проверка поля"},props=>React.createElement("input",{...props,id:"palette-field"})),',
            '...["text","muted","danger","success","warning"].map(token=>React.createElement("p",{key:"text-"+token,id:"palette-"+token,style:{color:"var(--mb-"+token+")"}},token))));',
          ].join('\n'),
        });
        await expect(page.locator('#palette-field')).toBeVisible();
        await page.getByRole('button', { name: 'primary', exact: true }).focus();
        const pairs = await root.evaluate((element) => {
          const bg = getComputedStyle(element).backgroundColor;
          const entries = Array.from(
            element.querySelectorAll(
              '#palette-probe button, #palette-probe p, #palette-field, nav a',
            ),
          );
          return entries.flatMap((entry) => {
            const css = getComputedStyle(entry);
            const surface = css.backgroundColor === 'rgba(0, 0, 0, 0)' ? bg : css.backgroundColor;
            const text = {
              name: entry.textContent || entry.id,
              foreground: css.color,
              background: surface,
              minimum: 4.5,
            };
            if (entry.id === 'palette-field')
              return [
                text,
                {
                  name: 'field border',
                  foreground: css.borderColor,
                  background: surface,
                  minimum: 3,
                },
              ];
            if (entry === document.activeElement)
              return [
                text,
                { name: 'focus', foreground: css.outlineColor, background: bg, minimum: 3 },
              ];
            return [text];
          });
        });
        const evidence = pairs.map((pair) => ({
          ...pair,
          ratio: contrastRatio(pair.foreground, pair.background),
        }));
        await info.attach('rendered-palette-contrast', {
          body: JSON.stringify({ themeName, accent: palette[0], evidence }, null, 2),
          contentType: 'application/json',
        });
        for (const pair of evidence)
          expect(pair.ratio, pair.name).toBeGreaterThanOrEqual(pair.minimum);
        await page.reload();
        await expect(page.getByLabel('Тема', { exact: true })).toHaveValue(themeName);
        await expect(page.getByLabel('Акцент', { exact: true })).toHaveValue(palette[0]);
        expect(
          await root.evaluate((element) =>
            getComputedStyle(element).getPropertyValue('--mb-accent').trim().toUpperCase(),
          ),
        ).toBe(palette[tone]);
        if (palette[0] === 'pine') {
          for (const width of [375, 1440]) {
            await page.setViewportSize({ width, height: 800 });
            await info.attach('palette-' + String(width), {
              body: await page.screenshot({ fullPage: true }),
              contentType: 'image/png',
            });
          }
        }
      },
    );
  }
}
test('uses default visual palette for invalid saved preferences and Russian option labels', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'messagebox.appearance.v1',
      '{"theme":"unknown","accent":"unknown"}',
    );
  });
  await page.goto('/messages');
  await expect(page.getByLabel('Тема', { exact: true })).toHaveValue('warm-light-v2');
  await expect(page.getByLabel('Акцент', { exact: true })).toHaveValue('pine');
  await expect(page.getByLabel('Тема', { exact: true }).locator('option:checked')).toHaveText(
    'Главная',
  );
  await expect(page.getByLabel('Акцент', { exact: true }).locator('option:checked')).toHaveText(
    'Хвоя',
  );
  const colors = await page.locator('[data-mb-theme]').evaluate((element) => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.getPropertyValue('--mb-accent').trim().toUpperCase()];
  });
  expect(colors).toEqual(['rgb(245, 245, 245)', '#466C5B']);
});

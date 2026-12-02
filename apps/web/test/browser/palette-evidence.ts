import { expect, type Page, type TestInfo } from '@playwright/test';
export const paletteCases = [
  ['cobalt', '#365AA3', '#A6BAE7', '#28447A'],
  ['arctic', '#4D7588', '#AACDDD', '#3A5866'],
  ['pine', '#466C5B', '#A5C7B6', '#345144'],
  ['lichen', '#737248', '#CBC89F', '#565636'],
  ['elderberry', '#62436E', '#C5ACD2', '#4A3252'],
  ['mulberry', '#753765', '#D49EC8', '#58294C'],
  ['mocha', '#72574C', '#D2B4A7', '#564139'],
  ['cashmere', '#766974', '#C7B7C4', '#584F57'],
] as const;
export const themeCases = [
  ['warm-light-v2', '#F5F5F5', 1],
  ['gray', '#2D2D2D', 2],
  ['contrast', '#D7D7D5', 3],
] as const;
function luminance(color: string): number {
  const channels = color.match(/\d+(\.\d+)?/g)?.map(Number);
  if (channels?.length !== 3) throw new Error('Expected opaque RGB: ' + color);
  return channels.reduce((sum, channel, index) => {
    const value = channel / 255;
    return (
      sum +
      (index === 0 ? 0.2126 : index === 1 ? 0.7152 : 0.0722) *
        (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground),
    b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export async function checkAppearanceGeometry(
  page: Page,
  info: TestInfo,
  width: number,
): Promise<void> {
  const geometry = await page.locator('select').evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height, top: box.top, bottom: box.bottom };
    }),
  );
  expect(geometry).toHaveLength(2);
  for (const box of geometry) {
    expect(box.height).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeLessThanOrEqual(64);
  }
  await info.attach('appearance-geometry', {
    body: JSON.stringify({ width, geometry }),
    contentType: 'application/json',
  });
  if (width === 375 || width === 1440)
    await info.attach('layout-' + String(width), {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
}

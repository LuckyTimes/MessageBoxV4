import { it, expect } from 'vitest';
import type { AttachmentsFixture } from './media-delivery.js';
import { uploaded, contentUrl, auth } from './media-delivery-matrix.js';
export function registerHttpRanges(get: () => AttachmentsFixture): void {
  it.each(['bytes=0-0', 'bytes=131072-131072', 'bytes=131070-', 'bytes=-3'] as const)(
    'HTTP %s matches exact authorized bytes',
    async (range) => {
      const value = await uploaded(get());
      const response = await fetch(contentUrl(value.path), {
        headers: { ...auth(value.context), range },
      });
      expect(response.status).toBe(206);
      const start = range === 'bytes=0-0' ? 0 : range === 'bytes=131072-131072' ? 131072 : 131070;
      const length = start === 131070 ? 3 : 1;
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(
        value.bytes.slice(start, start + length),
      );
      expect(response.headers.get('content-length')).toBe(String(length));
      expect(response.headers.get('content-range')).toBe(
        'bytes ' + String(start) + '-' + String(start + length - 1) + '/131073',
      );
    },
    30000,
  );
  it.each(['bytes=131073-', 'bytes=9007199254740992-', 'bytes=-0', 'bytes=4-3'])(
    'authorized HTTP %s refuses without attachment headers',
    async (range) => {
      const value = await uploaded(get());
      const response = await fetch(contentUrl(value.path), {
        headers: { ...auth(value.context), range },
      });
      expect(response.status).toBe(416);
      expect(response.headers.get('content-disposition')).toBeNull();
      expect(response.headers.get('content-type')).toBe('application/json');
    },
    30000,
  );
}

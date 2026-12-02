import { InvalidAttachmentError } from './attachments.js';
/** Keep PostgreSQL fractional seconds; Date#toISOString would truncate to milliseconds. */
export function attachmentTimestamp(value: string): string {
  const normalized = value
    .replace(' ', 'T')
    .replace(/([+-]\d{2})$/u, '$1:00')
    .replace(/([+-]\d{2})(\d{2})$/u, '$1:$2');
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u.test(normalized) ||
    !Number.isFinite(Date.parse(normalized))
  )
    throw new InvalidAttachmentError();
  const fraction = (/\.(\d+)/u.exec(normalized)?.[1] ?? '').replace(/0+$/u, '').padEnd(3, '0');
  const base = new Date(Date.parse(normalized.replace(/\.\d+(?=Z|[+-])/u, '')))
    .toISOString()
    .slice(0, 19);
  return base + '.' + fraction + 'Z';
}
export function compareAttachmentTime(left: string, right: string): number {
  const a = attachmentTimestamp(left),
    b = attachmentTimestamp(right);
  const second = (v: string): number => Date.parse(v.replace(/\.\d+(?=Z|[+-])/u, ''));
  const delta = second(a) - second(b);
  if (delta !== 0) return delta;
  const af = /\.(\d+)/u.exec(a)?.[1] ?? '',
    bf = /\.(\d+)/u.exec(b)?.[1] ?? '';
  const length = Math.max(af.length, bf.length);
  return af.padEnd(length, '0') === bf.padEnd(length, '0')
    ? 0
    : af.padEnd(length, '0') < bf.padEnd(length, '0')
      ? -1
      : 1;
}

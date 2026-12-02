import type { ContactJson } from './contact-json.decoder.js';

declare global {
  interface JSON {
    rawJSON(text: string): Readonly<{ rawJSON: string }>;
    isRawJSON(value: unknown): boolean;
  }
}

function invalidJson(): never {
  throw new TypeError('Contact JSON is invalid.');
}

function checkedString(value: string): string {
  if (!value.isWellFormed() || value.includes('\0')) return invalidJson();
  return value;
}

function checkedInteger(value: bigint): bigint {
  if (value < -9223372036854775808n || value > 9223372036854775807n) return invalidJson();
  return value;
}

function copyPrimitive(value: unknown): ContactJson {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return checkedString(value);
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'bigint') return checkedInteger(value);
  return invalidJson();
}

function requireDataObject(value: object): void {
  if (JSON.isRawJSON(value)) return invalidJson();
  const prototype: unknown = Object.getPrototypeOf(value);
  const expected: unknown = Array.isArray(value) ? Array.prototype : Object.prototype;
  if (prototype !== expected && prototype !== null) return invalidJson();
  if (Object.getOwnPropertySymbols(value).length !== 0) return invalidJson();
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!('value' in descriptor)) return invalidJson();
  }
}

function copyJson(value: unknown, ancestors: Set<object>, depth: number): ContactJson {
  if (depth > 512) return invalidJson();
  if (value === null || typeof value !== 'object') return copyPrimitive(value);
  requireDataObject(value);
  if (ancestors.has(value)) return invalidJson();
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      const items: readonly unknown[] = value;
      if (Object.keys(value).length !== items.length) return invalidJson();
      return Object.freeze(Array.from(items, (item) => copyJson(item, ancestors, depth + 1)));
    }
    return Object.freeze(
      Object.fromEntries(
        Object.entries(Object.getOwnPropertyDescriptors(value)).map(([key, descriptor]) => {
          if (!key.isWellFormed() || key.includes('\0')) return invalidJson();
          const item: unknown = descriptor.value;
          return [key, copyJson(item, ancestors, depth + 1)];
        }),
      ),
    );
  } finally {
    ancestors.delete(value);
  }
}

export function copyContactJson(value: unknown): ContactJson {
  return copyJson(value, new Set<object>(), 0);
}

export function encodeContactJson(value: unknown): string {
  const copied = copyContactJson(value);
  return JSON.stringify(copied, (_key: string, item: unknown): unknown =>
    typeof item === 'bigint' ? JSON.rawJSON(item.toString()) : item,
  );
}

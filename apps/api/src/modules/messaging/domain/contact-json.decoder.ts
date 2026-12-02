export type ContactJson =
  null | boolean | number | bigint | string | readonly ContactJson[] | ContactJsonObject;
export interface ContactJsonObject {
  readonly [key: string]: ContactJson;
}
export type ContactPhones = readonly ContactJson[] | ContactJsonObject;

function invalidJson(): never {
  throw new TypeError('Contact JSON is invalid.');
}

function decodedNumber(token: string, value: number): number | bigint {
  if (!Number.isFinite(value)) return invalidJson();
  if (!/^-?[0-9]+$/.test(token)) return value;
  const exact = BigInt(token);
  if (exact < -9223372036854775808n || exact > 9223372036854775807n) return value;
  return Number.isSafeInteger(value) ? value : exact;
}

function decodedScalar(token: string): ContactJson {
  const value: unknown = JSON.parse(token);
  if (typeof value === 'string') {
    if (!value.isWellFormed()) return invalidJson();
    return value;
  }
  if (typeof value === 'number') return decodedNumber(token, value);
  if (value === null || typeof value === 'boolean') return value;
  return invalidJson();
}

class ContactJsonDecoder {
  private offset = 0;

  constructor(private readonly raw: string) {}

  decode(): ContactJson {
    JSON.parse(this.raw);
    const value = this.readValue(0);
    this.skipWhitespace();
    if (this.offset !== this.raw.length) return invalidJson();
    return value;
  }

  private skipWhitespace(): void {
    const whitespace = /[ \t\r\n]*/y;
    whitespace.lastIndex = this.offset;
    const match = whitespace.exec(this.raw);
    this.offset += match?.[0].length ?? 0;
  }

  private consume(expected: string): void {
    this.skipWhitespace();
    if (this.raw[this.offset] !== expected) return invalidJson();
    this.offset += 1;
  }

  private readValue(depth: number): ContactJson {
    this.skipWhitespace();
    const first = this.raw[this.offset];
    if (first === '[' || first === '{') {
      if (depth + 1 >= 512) return invalidJson();
      return first === '[' ? this.readArray(depth + 1) : this.readObject(depth + 1);
    }
    return this.readScalar();
  }

  private readScalar(): ContactJson {
    const token =
      /"(?:[^"\\]|\\.)*"|true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
    token.lastIndex = this.offset;
    const match = token.exec(this.raw);
    if (!match) return invalidJson();
    this.offset += match[0].length;
    return decodedScalar(match[0]);
  }

  private readArray(depth: number): readonly ContactJson[] {
    this.consume('[');
    this.skipWhitespace();
    const items: ContactJson[] = [];
    if (this.raw[this.offset] === ']') {
      this.consume(']');
      return Object.freeze(items);
    }
    for (;;) {
      items.push(this.readValue(depth));
      this.skipWhitespace();
      if (this.raw[this.offset] === ']') break;
      this.consume(',');
    }
    this.consume(']');
    return Object.freeze(items);
  }

  private readObject(depth: number): ContactPhones {
    this.consume('{');
    this.skipWhitespace();
    const entries = new Map<string, ContactJson>();
    if (this.raw[this.offset] === '}') {
      this.consume('}');
      return Object.freeze([]);
    }
    for (;;) {
      this.skipWhitespace();
      const key = this.readScalar();
      if (typeof key !== 'string') return invalidJson();
      this.consume(':');
      entries.set(key, this.readValue(depth));
      this.skipWhitespace();
      if (this.raw[this.offset] === '}') break;
      this.consume(',');
    }
    this.consume('}');
    const keys = [...entries.keys()];
    return keys.every((key, index) => key === String(index))
      ? Object.freeze([...entries.values()])
      : Object.freeze(Object.fromEntries(entries));
  }
}

function requirePhoneCharacters(value: ContactJson): void {
  if (typeof value === 'string' && value.includes('\0')) return invalidJson();
  if (value === null || typeof value !== 'object') return;
  for (const [key, item] of Object.entries<ContactJson>(value)) {
    if (key.includes('\0')) return invalidJson();
    requirePhoneCharacters(item);
  }
}

function requirePhones(value: ContactJson): ContactPhones {
  if (value === null || typeof value !== 'object') return invalidJson();
  requirePhoneCharacters(value);
  return value;
}

function isJsonObject(value: ContactJson): value is ContactJsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function decodeContactRequestPhones(raw: string): ContactPhones {
  const body = new ContactJsonDecoder(raw).decode();
  if (!isJsonObject(body) || !Object.hasOwn(body, 'phones')) return invalidJson();
  return requirePhones(body['phones'] ?? null);
}

export function decodeStoredContactPhones(raw: string): ContactPhones {
  return requirePhones(new ContactJsonDecoder(raw).decode());
}

export function decodeBindingRequestPhones(raw: string): ContactPhones {
  const body = new ContactJsonDecoder(raw).decode();
  if (!isJsonObject(body)) return invalidJson();
  const target = body['target'];
  if (
    target === undefined ||
    !isJsonObject(target) ||
    target['kind'] !== 'new' ||
    !Object.hasOwn(target, 'phones')
  )
    return invalidJson();
  return requirePhones(target['phones'] ?? null);
}

export function decodeDialogBindingRequestPhones(raw: string): ContactPhones {
  const body = new ContactJsonDecoder(raw).decode();
  if (!isJsonObject(body)) return invalidJson();
  const binding = body['binding'];
  if (binding === undefined || !isJsonObject(binding)) return invalidJson();
  const target = binding['target'];
  if (
    target === undefined ||
    !isJsonObject(target) ||
    target['kind'] !== 'new' ||
    !Object.hasOwn(target, 'phones')
  )
    return invalidJson();
  return requirePhones(target['phones'] ?? null);
}

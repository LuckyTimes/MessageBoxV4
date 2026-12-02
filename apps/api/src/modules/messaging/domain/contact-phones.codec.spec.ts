import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Contact, InvalidContactError } from './contact.entity.js';
import type { ContactPhones } from './contact.entity.js';
import { decodeContactRequestPhones, decodeStoredContactPhones } from './contact-json.decoder.js';
import { copyContactJson, encodeContactJson } from './contact-json.encoder.js';

interface FrozenPhoneCase {
  readonly id: string;
  readonly rawBody: string;
  readonly sourceStore: { readonly status: string; readonly encoded: string | null };
  readonly sourceDatabase: { readonly canonical: string | null };
  readonly sourceResponse: { readonly status: string; readonly encoded: string | null };
}
function fixtureRecord(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid frozen fixture record');
  return Object.fromEntries(Object.entries(value));
}
function fixtureString(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Invalid frozen fixture string');
  return value;
}
function nullableFixtureString(value: unknown): string | null {
  return value === null ? null : fixtureString(value);
}
function fixtureCase(value: unknown): FrozenPhoneCase {
  const item = fixtureRecord(value);
  const store = fixtureRecord(item['sourceStore']);
  const database = fixtureRecord(item['sourceDatabase']);
  const response = fixtureRecord(item['sourceResponse']);
  return {
    id: fixtureString(item['id']),
    rawBody: fixtureString(item['rawBody']),
    sourceStore: {
      status: fixtureString(store['status']),
      encoded: nullableFixtureString(store['encoded']),
    },
    sourceDatabase: { canonical: nullableFixtureString(database['canonical']) },
    sourceResponse: {
      status: fixtureString(response['status']),
      encoded: nullableFixtureString(response['encoded']),
    },
  };
}
function frozenCases(): readonly FrozenPhoneCase[] {
  const value: unknown = JSON.parse(
    readFileSync(
      new URL('../../../../test/fixtures/contact-phone-parity.json', import.meta.url),
      'utf8',
    ),
  );
  const items = fixtureRecord(value)['cases'];
  if (!Array.isArray(items)) throw new Error('Invalid frozen fixture cases');
  const values: readonly unknown[] = items;
  return values.map(fixtureCase);
}
const vectors = { cases: frozenCases() };

const numericToken = Symbol('exact-number');
function decimalToken(raw: string): string {
  const match = /^(-?)([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(raw);
  const whole = match?.[2];
  if (!match || whole === undefined) throw new Error('Invalid independent number token');
  const fraction = match[3] ?? '';
  const digits = (whole + fraction).replace(/^0+/, '');
  if (digits === '') return '0e0';
  const coefficient = digits.replace(/0+$/, '');
  const exponent = Number(match[4] ?? '0') - fraction.length + digits.length - coefficient.length;
  return (match[1] ?? '') + coefficient + 'e' + String(exponent);
}
function semanticJson(raw: string): unknown {
  const value: unknown = JSON.parse(
    raw,
    (_key: string, item: unknown, context?: { readonly source?: string }): unknown => {
      if (typeof item !== 'number') return item;
      if (!context?.source) throw new Error('Independent native token context missing');
      return { [numericToken]: decimalToken(context.source) };
    },
  );
  return value;
}
const accepted = vectors.cases.filter((item) => item.sourceResponse.status === 'ok');
const rejected = vectors.cases.filter((item) => item.sourceResponse.status !== 'ok');
function storedString(item: (typeof accepted)[number]): string {
  if (item.sourceDatabase.canonical === null) throw new Error('Missing frozen canonical stage');
  return item.sourceDatabase.canonical;
}
function sourceString(item: (typeof accepted)[number], stage: 'store' | 'response'): string {
  const encoded = stage === 'store' ? item.sourceStore.encoded : item.sourceResponse.encoded;
  if (typeof encoded !== 'string') throw new Error('Missing frozen PHP stage');
  return encoded;
}

it.each(accepted)('preserves frozen PHP store and response values for $id', (item) => {
  const stored = encodeContactJson(decodeContactRequestPhones(item.rawBody));
  const response = encodeContactJson(decodeStoredContactPhones(storedString(item)));

  expect(semanticJson(stored)).toEqual(semanticJson(sourceString(item, 'store')));
  expect(semanticJson(response)).toEqual(semanticJson(sourceString(item, 'response')));
});
it.each(rejected)('safely rejects the frozen rejected input $id', (item) => {
  expect(() => decodeContactRequestPhones(item.rawBody)).toThrow();
});
it('selects all thirty-one frozen cases exactly once', () => {
  expect(vectors.cases).toHaveLength(31);
  expect(new Set(vectors.cases.map((item) => item.id)).size).toBe(31);
  expect(accepted).toHaveLength(24);
  expect(rejected).toHaveLength(7);
});
it('preserves escaped duplicate numeric key first-position and last-value semantics', () => {
  const phones = decodeContactRequestPhones('{"phones":{"\\u0030":"first","0":"last","1":"one"}}');

  expect(encodeContactJson(phones)).toBe('["last","one"]');
});
it('keeps reversed duplicate keys as a stored object before canonical database decoding', () => {
  const phones = decodeContactRequestPhones('{"phones":{"\\u0031":"first","0":"zero","1":"last"}}');

  expect(Array.isArray(phones)).toBe(false);
  expect(encodeContactJson(phones)).toBe('{"0":"zero","1":"last"}');
  expect(encodeContactJson(decodeStoredContactPhones('{"0":"zero","1":"last"}'))).toBe(
    '["zero","last"]',
  );
});
it('checks full-request nesting even when the deeply nested field will be stripped', () => {
  const body = '{"phones":[],"ignored":' + '['.repeat(511) + '0' + ']'.repeat(511) + '}';

  expect(() => decodeContactRequestPhones(body)).toThrow();
});
it('accepts the adjacent full-request nesting boundary in a stripped field', () => {
  const body = '{"phones":[],"ignored":' + '['.repeat(510) + '0' + ']'.repeat(510) + '}';

  expect(encodeContactJson(decodeContactRequestPhones(body))).toBe('[]');
});
it('preserves prototype-named own properties without changing any prototype', () => {
  const phones = decodeContactRequestPhones(
    '{"phones":{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}}',
  );

  expect(Object.getPrototypeOf(phones)).toBe(Object.prototype);
  expect(Object.hasOwn(phones, '__proto__')).toBe(true);
  expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false);
  expect(encodeContactJson(phones)).toBe(
    '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}',
  );
});
it('keeps signed-int64 numbers exact and exposes no native wrapper properties', () => {
  const phones = decodeContactRequestPhones(
    '{"phones":[9223372036854775807,-9223372036854775808,9007199254740993]}',
  );

  expect(phones).toEqual([9223372036854775807n, -9223372036854775808n, 9007199254740993n]);
  expect(encodeContactJson({ phones })).toBe(
    '{"phones":[9223372036854775807,-9223372036854775808,9007199254740993]}',
  );
});
it.each([
  { name: 'positive outside64 bigint', value: 9223372036854775808n },
  { name: 'negative outside64 bigint', value: -9223372036854775809n },
  { name: 'nonfinite number', value: Infinity },
  { name: 'NaN', value: NaN },
  { name: 'undefined', value: undefined },
  { name: 'symbol', value: Symbol('invalid') },
  { name: 'callback', value: () => 0 },
  { name: 'native rawJSON wrapper', value: JSON.rawJSON('9223372036854775807') },
  { name: 'nonstandard prototype', value: new Date(0) },
  { name: 'NUL string', value: '\0' },
  { name: 'unpaired surrogate', value: '\ud800' },
])('rejects unsafe encoder input $name', ({ value }) => {
  expect(() => encodeContactJson([value])).toThrow(TypeError);
});
it('copies and freezes nested input before subsequent caller mutation', () => {
  const input = { mobile: [9223372036854775807n] };
  const copied = copyContactJson(input);
  input.mobile[0] = 1n;

  expect(encodeContactJson(copied)).toBe('{"mobile":[9223372036854775807]}');
  expect(Object.isFrozen(copied)).toBe(true);
});
it('rejects accessor values without executing them', () => {
  let accessed = false;
  const input = Object.defineProperty({}, 'mobile', {
    enumerable: true,
    get() {
      accessed = true;
      return [];
    },
  });

  expect(() => encodeContactJson(input)).toThrow(TypeError);
  expect(accessed).toBe(false);
});
it('rejects cyclic JSON instead of recursing indefinitely', () => {
  const input: Record<string, unknown> = {};
  input['cycle'] = input;

  expect(() => encodeContactJson(input)).toThrow(TypeError);
});
it('rejects sparse arrays instead of silently inserting null values', () => {
  const input = Array<unknown>(1);

  expect(() => encodeContactJson(input)).toThrow(TypeError);
});
it('does not mistake an ordinary rawJSON-named JSON field for a native wrapper', () => {
  expect(encodeContactJson({ rawJSON: 'legitimate data' })).toBe('{"rawJSON":"legitimate data"}');
});

it('ignores a NUL in a stripped unknown field while preserving valid phones', () => {
  const body = '{"phones":[],"ignored":"\\u0000"}';

  expect(encodeContactJson(decodeContactRequestPhones(body))).toBe('[]');
});
it('rejects a NUL in an actual phone object key before persistence', () => {
  const body = '{"phones":{"bad\\u0000key":"value"}}';

  expect(() => decodeContactRequestPhones(body)).toThrow(TypeError);
});

const contactInput = {
  id: '10000000-0000-4000-8000-000000000033',
  tenantId: '20000000-0000-4000-8000-000000000033',
  displayName: 'Synthetic codec contact',
  groupId: null,
};
it('creates a contact with exact immutable bigint phones before caller mutation', () => {
  const phones = { mobile: [9223372036854775807n, -9223372036854775808n] };
  const contact = Contact.create({ ...contactInput, phones });
  phones.mobile[0] = 1n;

  expect(encodeContactJson(contact.snapshot().phones)).toBe(
    '{"mobile":[9223372036854775807,-9223372036854775808]}',
  );
  expect(Object.isFrozen(contact.snapshot())).toBe(true);
  expect(Object.isFrozen(contact.snapshot().phones)).toBe(true);
  expect(contact.snapshot().phones).not.toBe(phones);
});
it('restores a contact by independently copying bigint phones without changing its name', () => {
  const phones = { mobile: [9007199254740993n] };
  const restored = Contact.restore({ ...contactInput, displayName: ' Existing ', phones });
  phones.mobile[0] = 1n;

  expect(encodeContactJson(restored.snapshot().phones)).toBe('{"mobile":[9007199254740993]}');
  expect(restored.snapshot().displayName).toBe(' Existing ');
  expect(restored.snapshot().phones).not.toBe(phones);
  expect(Object.isFrozen(restored.snapshot().phones)).toBe(true);
});
const invalidDomainPhones: readonly { readonly name: string; readonly phones: ContactPhones }[] = [
  { name: 'positive outside64 bigint', phones: [9223372036854775808n] },
  { name: 'negative outside64 bigint', phones: [-9223372036854775809n] },
  { name: 'native rawJSON wrapper', phones: JSON.rawJSON('9223372036854775807') },
  { name: 'nonfinite number', phones: [Infinity] },
  { name: 'malformed Unicode', phones: ['\ud800'] },
];
it.each(invalidDomainPhones)('keeps InvalidContactError ownership for $name', ({ phones }) => {
  expect(() => Contact.create({ ...contactInput, phones })).toThrow(InvalidContactError);
  expect(() => Contact.restore({ ...contactInput, phones })).toThrow(InvalidContactError);
});

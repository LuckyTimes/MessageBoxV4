import {
  MessageBoxContactDetailsResponse,
  MessageBoxContactListResponse,
  MessageBoxContactResponse,
  MessageBoxCreatedContactResponse,
} from '@app/contracts';
import { z } from 'zod';

export type ContactResponseKind = 'list' | 'created' | 'details';
type ContactView<T> = Readonly<{ metadata: T; phonesJson: string }>;
const listMetadata = MessageBoxContactListResponse.omit({ items: true });
const contactMetadata = MessageBoxContactResponse.omit({ phones: true }).strict();
const createdMetadata = MessageBoxCreatedContactResponse.omit({ phones: true });
const detailsMetadata = MessageBoxContactDetailsResponse.omit({ phones: true });

export type ContactResponse =
  | Readonly<{
      kind: 'list';
      items: readonly ContactView<z.infer<typeof contactMetadata>>[];
      nextCursor: string | null;
    }>
  | Readonly<{ kind: 'created'; contact: ContactView<z.infer<typeof createdMetadata>> }>
  | Readonly<{ kind: 'details'; contact: ContactView<z.infer<typeof detailsMetadata>> }>;

class NumericLexeme {
  readonly source: string;

  constructor(source: string) {
    this.source = source;
  }
}

type ExactJson =
  null | boolean | string | NumericLexeme | ExactJson[] | { readonly [key: string]: ExactJson };

const numberSource = z.object({
  source: z.string().regex(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/),
});

// The installed JSON.parse type declares two parameters; the native optional
// third argument is unknown until validated. Missing native support is an error.
function preserveNumber(_key: string, value: unknown, context?: unknown): unknown {
  if (typeof value !== 'number') return value;
  return new NumericLexeme(numberSource.parse(context).source);
}

function isRecord(value: ExactJson): value is Readonly<Record<string, ExactJson>> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof NumericLexeme)
  );
}

function jsonTree(value: unknown): ExactJson {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (value instanceof NumericLexeme) return value;
  if (Array.isArray(value)) return value.map((item: unknown) => jsonTree(item));
  if (typeof value === 'object') {
    const result: Record<string, ExactJson> = {};
    for (const [key, item] of Object.entries(value)) {
      Object.defineProperty(result, key, {
        value: jsonTree(item),
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    return result;
  }
  throw new TypeError('Invalid contact JSON.');
}

function stringifyExact(value: ExactJson): string {
  if (value instanceof NumericLexeme) return value.source;
  if (Array.isArray(value)) return '[' + value.map(stringifyExact).join(',') + ']';
  if (isRecord(value)) {
    const entries = Object.entries(value).map(
      ([key, item]) => JSON.stringify(key) + ':' + stringifyExact(item),
    );
    return '{' + entries.join(',') + '}';
  }
  return JSON.stringify(value);
}

function metadataInteger(source: string): number {
  const number = Number(source);
  if (!Number.isSafeInteger(number)) throw new TypeError('Invalid contact metadata.');
  const [significand, exponent] = source.split(/[eE]/);
  if (significand === undefined) throw new TypeError('Invalid contact metadata.');
  const coefficient = significand.replace(/[-.]/g, '').replace(/^0+/, '');
  const significant = coefficient.replace(/0+$/, '');
  if (significant === '') return number;
  const fractionLength = significand.split('.')[1]?.length ?? 0;
  const power = Number(exponent ?? '0') - fractionLength + coefficient.length - significant.length;
  const expected = String(Math.abs(number));
  if (power < 0 || power !== expected.length - significant.length) {
    throw new TypeError('Invalid contact metadata.');
  }
  if (significant + '0'.repeat(power) !== expected) {
    throw new TypeError('Invalid contact metadata.');
  }
  return number;
}

function ordinaryMetadata(value: ExactJson): unknown {
  if (value instanceof NumericLexeme) {
    return metadataInteger(value.source);
  }
  if (Array.isArray(value)) return value.map(ordinaryMetadata);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, ordinaryMetadata(item)]),
    );
  }
  return value;
}

function readContact<T>(value: ExactJson, schema: z.ZodType<T>): ContactView<T> {
  if (!isRecord(value)) throw new TypeError('Invalid contact row.');
  const { phones, ...metadata } = value;
  if (phones === undefined || (!Array.isArray(phones) && !isRecord(phones))) {
    throw new TypeError('Invalid contact phones.');
  }
  return {
    metadata: schema.parse(ordinaryMetadata(metadata)),
    phonesJson: stringifyExact(phones),
  };
}

function readList(value: ExactJson): ContactResponse {
  if (!isRecord(value)) throw new TypeError('Invalid contacts list.');
  const { items, ...metadata } = value;
  if (!Array.isArray(items)) throw new TypeError('Invalid contacts list.');
  const parsed = listMetadata.parse(ordinaryMetadata(metadata));
  return {
    kind: 'list',
    items: items.map((item) => readContact(item, contactMetadata)),
    nextCursor: parsed.next_cursor,
  };
}

export function decodeContactResponse(text: string, kind: ContactResponseKind): ContactResponse {
  const parsed: unknown = JSON.parse(text, preserveNumber);
  const tree = jsonTree(parsed);
  switch (kind) {
    case 'list':
      return readList(tree);
    case 'created':
      return { kind, contact: readContact(tree, createdMetadata) };
    case 'details':
      return { kind, contact: readContact(tree, detailsMetadata) };
  }
}

import { gzipSync } from 'node:zlib';
import frozen from './contact-phone-parity.json' with { type: 'json' };

export interface HttpPhoneCase {
  readonly id: string;
  readonly group: 'source' | 'parser' | 'charset' | 'form' | 'alias' | 'security' | 'other';
  readonly expectation:
    'measure-source' | 'accept' | 'reject' | 'auth-reject' | 'foreign-list' | 'health';
  readonly body: string | Buffer;
  readonly contentType?: string;
  readonly contentEncoding?: string;
  readonly method?: 'GET' | 'POST';
  readonly path?: string;
  readonly authority?:
    | 'missing-cookie'
    | 'invalid-cookie'
    | 'wrong-origin'
    | 'missing-csrf'
    | 'wrong-csrf'
    | 'foreign-group'
    | 'foreign-list';
}
export interface HttpPhoneVector extends HttpPhoneCase {
  readonly index: number;
}
const common = '{"display_name":"Control","phones":["+1"]}';
const charsetBody = '{"display_name":"Charset","phones":["é","🙂"]}';

function sizedBody(bytes: number): string {
  const prefix = '{"display_name":"Limit","phones":[],"ignored":"';
  const suffix = '"}';
  return prefix + 'x'.repeat(bytes - Buffer.byteLength(prefix + suffix)) + suffix;
}
function utf16(raw: string, endian: 'le' | 'be'): Buffer {
  const bytes = Buffer.from(raw, 'utf16le');
  if (endian === 'be') bytes.swap16();
  return Buffer.concat([Buffer.from(endian === 'le' ? [255, 254] : [254, 255]), bytes]);
}
function utf32(raw: string, endian: 'le' | 'be'): Buffer {
  const characters = Array.from(raw);
  const bytes = Buffer.alloc(characters.length * 4);
  let offset = 0;
  for (const character of characters) {
    const point = character.codePointAt(0);
    if (point === undefined) throw new Error('Missing synthetic Unicode point');
    if (endian === 'le') bytes.writeUInt32LE(point, offset);
    else bytes.writeUInt32BE(point, offset);
    offset += 4;
  }
  const bom = endian === 'le' ? [255, 254, 0, 0] : [0, 0, 254, 255];
  return Buffer.concat([Buffer.from(bom), bytes]);
}

const source: readonly HttpPhoneCase[] = frozen.cases.map((item): HttpPhoneCase => ({
  id: item.id,
  group: 'source',
  expectation: 'measure-source',
  body: item.rawBody,
}));
type ControlOptions = Omit<HttpPhoneCase, 'id' | 'group' | 'body' | 'expectation'>;
type ControlDefinition = readonly [
  id: string,
  expectation: HttpPhoneCase['expectation'],
  body: string | Buffer,
  options?: ControlOptions,
];
function controls(
  group: HttpPhoneCase['group'],
  definitions: readonly ControlDefinition[],
): readonly HttpPhoneCase[] {
  return definitions.map(([id, expectation, body, options]) => ({
    id: group + '-' + id,
    group,
    expectation,
    body,
    ...options,
  }));
}
const parser = controls('parser', [
  ['malformed-json', 'reject', '{"display_name":"Bad","phones":[}'],
  ['strict-scalar', 'reject', '42'],
  ['root-array', 'reject', '[]'],
  ['text-plain', 'reject', common, { contentType: 'text/plain' }],
  ['empty-body', 'reject', ''],
  ['limit-exact', 'accept', sizedBody(102400)],
  ['limit-over', 'reject', sizedBody(102401)],
  [
    'gzip-safe-integer',
    'accept',
    gzipSync(Buffer.from('{"display_name":"Gzip","phones":[9007199254740991]}')),
    { contentEncoding: 'gzip' },
  ],
  ['unsupported-encoding', 'reject', common, { contentEncoding: 'unsupported' }],
  [
    'unsupported-charset',
    'reject',
    common,
    { contentType: 'application/json; charset=iso-8859-1' },
  ],
]);
const charset = controls('charset', [
  ['utf8-bom', 'accept', Buffer.concat([Buffer.from([239, 187, 191]), Buffer.from(charsetBody)])],
  [
    'utf16le',
    'accept',
    utf16(charsetBody, 'le'),
    { contentType: 'application/json; charset=utf-16le' },
  ],
  [
    'utf16be',
    'accept',
    utf16(charsetBody, 'be'),
    { contentType: 'application/json; charset=utf-16be' },
  ],
  [
    'utf32le',
    'accept',
    utf32(charsetBody, 'le'),
    { contentType: 'application/json; charset=utf-32le' },
  ],
  [
    'utf32be',
    'accept',
    utf32(charsetBody, 'be'),
    { contentType: 'application/json; charset=utf-32be' },
  ],
]);
const form = controls('form', [
  [
    'string-array',
    'accept',
    'display_name=Form&phones[0]=%2B1&phones[1]=9007199254740993',
    { contentType: 'application/x-www-form-urlencoded' },
  ],
  [
    'nested-associative',
    'accept',
    'display_name=Form&phones[home]=%2B2&phones[work][0]=ext',
    { contentType: 'application/x-www-form-urlencoded' },
  ],
  [
    'latin1',
    'accept',
    'display_name=Form&phones[home]=caf%E9',
    { contentType: 'application/x-www-form-urlencoded; charset=iso-8859-1' },
  ],
  [
    'depth-overflow',
    'reject',
    'display_name=Form&phones' + '[x]'.repeat(33) + '=value',
    { contentType: 'application/x-www-form-urlencoded' },
  ],
]);
const alias = controls('alias', [
  ['uppercase', 'accept', common, { path: '/API/V1/CONTACTS' }],
  ['trailing-slash', 'accept', common, { path: '/api/v1/contacts/' }],
  ['query', 'accept', common, { path: '/api/v1/contacts?view=raw' }],
]);
const security = controls('security', [
  ['missing-cookie', 'auth-reject', common, { authority: 'missing-cookie' }],
  ['invalid-cookie', 'auth-reject', common, { authority: 'invalid-cookie' }],
  ['wrong-origin', 'auth-reject', common, { authority: 'wrong-origin' }],
  ['missing-csrf', 'auth-reject', common, { authority: 'missing-csrf' }],
  ['wrong-csrf', 'auth-reject', common, { authority: 'wrong-csrf' }],
  ['foreign-group', 'auth-reject', common, { authority: 'foreign-group' }],
  ['foreign-list', 'foreign-list', '', { authority: 'foreign-list', method: 'GET' }],
]);
const other = controls('other', [
  ['health', 'health', '', { method: 'GET', path: '/api/health' }],
  ['invalid-login', 'reject', '[]', { path: '/api/v1/auth/login' }],
]);
export const httpPhoneVectors: readonly HttpPhoneVector[] = [
  ...source,
  ...parser,
  ...charset,
  ...form,
  ...alias,
  ...security,
  ...other,
].map((item, index) => Object.freeze({ ...item, index }));
if (httpPhoneVectors.length !== 62 || new Set(httpPhoneVectors.map((item) => item.id)).size !== 62)
  throw new Error('The fixed HTTP inventory must contain sixty-two unique cases');

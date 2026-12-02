import { afterAll, beforeAll, expect, it } from 'vitest';
import { AppConfig } from '../../src/platform/config/app-config.js';
import type { CheckedAccessReadPlan } from '#modules/access';
import type {
  ListCursorContext,
  ListCursorRequest,
} from '../../src/modules/messaging/application/list-cursor.js';
import { EncryptedListCursor } from '../../src/modules/messaging/infrastructure/list-cursor.adapter.js';
import {
  openCursorCipher,
  sealCursorCipher,
} from '../../src/modules/messaging/infrastructure/cursor-cipher.js';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';

interface VisibleItem {
  readonly id: string;
  readonly displayName: string;
}
let fixture: DatabaseFixture;
let rows: readonly VisibleItem[];
let dbNow: number;
const key = Buffer.alloc(32, 34);
const config = new AppConfig({
  DATABASE_URL: 'postgresql://synthetic:synthetic@db/synthetic',
  LIST_CURSOR_KEY: key.toString('base64url'),
});
const cursor = new EncryptedListCursor(config);

beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
  const result = await fixture.admin.query<{ id: string; display_name: string; clock: string }>(
    "SELECT i::text AS id, 'Synthetic ' || i::text AS display_name, floor(extract(epoch FROM statement_timestamp()))::bigint::text AS clock FROM generate_series(1,125) i ORDER BY i",
  );
  const first = result.rows[0];
  if (!first) throw new Error('Synthetic projection missing');
  dbNow = Number(first.clock);
  rows = result.rows.map((row) => ({ id: row.id, displayName: row.display_name }));
});
afterAll(async () => {
  await fixture.close();
});

// Deliberately synthetic checked facts: these tests prove cursor mechanics, not authentication.
function authority(): CheckedAccessReadPlan {
  return {
    policyVersion: 'current-and-historical-v1',
    tenantId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    actorUserId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    isTenantAdmin: false,
    userGroupIds: [],
    permittedAccountIds: [],
    accountGroups: [],
    lifecycleRevision: 1,
    membershipRevision: 1n,
    credentialRevision: 1n,
    authRevision: 1n,
    accessRevision: 1,
    configVersion: 1,
  };
}
function context(): ListCursorContext {
  return {
    authority: authority(),
    purpose: 'contacts',
    scope: { kind: 'local_cookie' },
    query: { q: null, queue: null, groupIds: null, accountId: null, mode: null },
  };
}
function request(
  overrides: Partial<ListCursorRequest<VisibleItem>> = {},
): ListCursorRequest<VisibleItem> {
  return {
    context: context(),
    orderedItems: rows,
    serializeVisibleItem: (row) => JSON.stringify([row.id, row.displayName]),
    cursor: undefined,
    nowEpochSeconds: dbNow,
    ...overrides,
  };
}
function firstToken(): string {
  const token = cursor.page(request()).nextCursor;
  if (!token) throw new Error('Synthetic next cursor missing');
  return token;
}
function changedContext(authorityChanges: Partial<CheckedAccessReadPlan>): ListCursorContext {
  return { ...context(), authority: { ...authority(), ...authorityChanges } };
}

it('returns 50 then 50 then 25 without duplicates and allows replay of the same continuation', () => {
  const first = cursor.page(request());
  const second = cursor.page(request({ cursor: first.nextCursor ?? undefined }));
  const third = cursor.page(request({ cursor: second.nextCursor ?? undefined }));
  expect([first.items.length, second.items.length, third.items.length]).toEqual([50, 50, 25]);
  expect([...first.items, ...second.items, ...third.items]).toEqual(rows);
  expect(third.nextCursor).toBeNull();
  expect(cursor.page(request({ cursor: first.nextCursor ?? undefined })).items).toEqual(
    second.items,
  );
});
it('returns an honest empty page without a cursor', () => {
  expect(cursor.page(request({ orderedItems: [] }))).toEqual({ items: [], nextCursor: null });
});
it('uses distinct random IVs for independently issued opaque tokens', () => {
  const first = firstToken();
  const second = firstToken();
  expect(first).not.toBe(second);
  expect(first).not.toContain(authority().tenantId);
  expect(first.length).toBeLessThanOrEqual(1536);
});
it('retains original expiry across later pages instead of rolling it forward', () => {
  const token = firstToken();
  const second = cursor.page(request({ cursor: token, nowEpochSeconds: dbNow + 3599 }));
  expect(second.items).toHaveLength(50);
  expect(() =>
    cursor.page(
      request({
        cursor: second.nextCursor ?? undefined,
        nowEpochSeconds: dbNow + 3600,
      }),
    ),
  ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
});
it.each(['tenantId', 'actorUserId'] as const)('binds the current %s', (field) => {
  expect(() =>
    cursor.page(
      request({
        cursor: firstToken(),
        context: changedContext({ [field]: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }),
      }),
    ),
  ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
});
it.each(['lifecycleRevision', 'accessRevision', 'configVersion'] as const)(
  'binds current numeric authority revision %s',
  (field) => {
    expect(() =>
      cursor.page(
        request({
          cursor: firstToken(),
          context: changedContext({ [field]: 2 }),
        }),
      ),
    ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
  },
);
it.each(['membershipRevision', 'credentialRevision', 'authRevision'] as const)(
  'binds current identity revision %s',
  (field) => {
    expect(() =>
      cursor.page(
        request({
          cursor: firstToken(),
          context: changedContext({ [field]: 2n }),
        }),
      ),
    ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
  },
);
it('binds role authority and resource purpose independently', () => {
  const token = firstToken();
  expect(() =>
    cursor.page(
      request({
        cursor: token,
        context: changedContext({ isTenantAdmin: true }),
      }),
    ),
  ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
  expect(() =>
    cursor.page(
      request({
        cursor: token,
        context: { ...context(), purpose: 'dialogs' },
      }),
    ),
  ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
});
it.each(['q', 'queue', 'groupIds', 'accountId'] as const)(
  'binds raw query %s even if it does not change visible rows',
  (field) => {
    expect(() =>
      cursor.page(
        request({
          cursor: firstToken(),
          context: { ...context(), query: { ...context().query, [field]: 'different' } },
        }),
      ),
    ).toThrow(expect.objectContaining({ code: 'CURSOR_EXPIRED' }));
  },
);
it('invalidates on a visible change beyond the current page and on order changes', () => {
  const token = firstToken();
  const changed = rows.map((row) => (row.id === '125' ? { ...row, displayName: 'Changed' } : row));
  expect(() => cursor.page(request({ cursor: token, orderedItems: changed }))).toThrow(
    expect.objectContaining({ code: 'CURSOR_EXPIRED' }),
  );
  expect(() => cursor.page(request({ cursor: token, orderedItems: [...rows].reverse() }))).toThrow(
    expect.objectContaining({ code: 'CURSOR_EXPIRED' }),
  );
});
it('does not serialize Access account maps into the bounded payload or expose them in rows', () => {
  const groups = Array.from({ length: 1000 }, (_, index) => ({
    accountId: 'synthetic-' + index.toString(),
    groupIds: ['synthetic-group'],
  }));
  const page = cursor.page(request({ context: changedContext({ accountGroups: groups }) }));
  expect(page.nextCursor?.length).toBeLessThanOrEqual(1536);
  expect(page.items).toEqual(rows.slice(0, 50));
});
it.each(['', 'lc2.contacts.bad.bad.bad', 'A'.repeat(1537)])(
  'returns the same safe error for malformed or oversized continuation case %#',
  (token) => {
    expect(() => cursor.page(request({ cursor: token }))).toThrow(
      expect.objectContaining({
        code: 'CURSOR_EXPIRED',
        message: 'The list cursor is unavailable.',
      }),
    );
  },
);
it('rejects modified ciphertext, noncanonical encoding, and a rotated key', () => {
  const token = firstToken();
  const parts = token.split('.');
  const encrypted = parts[3];
  if (!encrypted) throw new Error('Synthetic envelope missing');
  parts[3] = (encrypted.startsWith('A') ? 'B' : 'A') + encrypted.slice(1);
  expect(() => cursor.page(request({ cursor: parts.join('.') }))).toThrow(
    expect.objectContaining({ code: 'CURSOR_EXPIRED' }),
  );
  expect(() => cursor.page(request({ cursor: token + '=' }))).toThrow(
    expect.objectContaining({ code: 'CURSOR_EXPIRED' }),
  );
  const rotated = new EncryptedListCursor(
    new AppConfig({
      DATABASE_URL: config.databaseUrl,
      LIST_CURSOR_KEY: Buffer.alloc(32, 35).toString('base64url'),
    }),
  );
  expect(() => rotated.page(request({ cursor: token }))).toThrow(
    expect.objectContaining({ code: 'CURSOR_EXPIRED' }),
  );
});
it('fails closed without a configured key even for an empty list', () => {
  const unavailable = new EncryptedListCursor(new AppConfig({ DATABASE_URL: config.databaseUrl }));
  expect(() => unavailable.page(request({ orderedItems: [] }))).toThrow(
    expect.objectContaining({ code: 'DEPENDENCY_UNAVAILABLE', kind: 'unavailable' }),
  );
});
it('keeps history and list cipher purposes separate and rejects invalid combinations', () => {
  const token = sealCursorCipher({ key, version: 'hc1', purpose: 'history', plaintext: '{}' });
  expect(openCursorCipher({ key, version: 'hc1', purpose: 'history', token })).toBe('{}');
  expect(() => openCursorCipher({ key, version: 'lc1', purpose: 'contacts', token })).toThrow();
  expect(() =>
    sealCursorCipher({ key, version: 'lc1', purpose: 'history', plaintext: '{}' }),
  ).toThrow();
  expect(() =>
    sealCursorCipher({ key, version: 'hc1', purpose: 'contacts', plaintext: '{}' }),
  ).toThrow();
});

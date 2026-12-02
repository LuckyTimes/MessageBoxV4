import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import {
  openLocalAuthAcceptanceFixture,
  type LocalAuthAcceptanceFixture,
} from '../fixtures/local-auth-acceptance.js';
import { LocalAuthCapacity } from '../fixtures/local-auth-capacity.js';
import { hashLocalBootstrapCredential } from '../../src/modules/identity/infrastructure/local-auth-bootstrap-credential.js';
let fixture: LocalAuthAcceptanceFixture;
let capacity: LocalAuthCapacity;
beforeAll(async () => {
  fixture = await openLocalAuthAcceptanceFixture();
  capacity = new LocalAuthCapacity(fixture);
});
afterEach(async () => {
  await capacity.clear();
  await fixture.clearGlobals();
});
afterAll(async () => {
  await fixture.close();
});
it('allows attempts one through fifteen then denies sixteen without resetting the bucket', async () => {
  const email = randomUUID() + '@example.invalid';
  expect((await fixture.reservations(email, 15)).every((v) => v.allowed)).toBe(true);
  const denied = await fixture.reserve(email);
  expect(denied.allowed).toBe(false);
  expect(denied.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  expect(denied.retryAfterSeconds).toBeLessThanOrEqual(901);
  const row = await fixture.terminal.seed.database.admin.query<{ attempts: number }>(
    'SELECT attempts FROM identity.local_login_attempts WHERE bucket_digest=$1',
    [Buffer.from(await fixture.bucket(email), 'hex')],
  );
  expect(row.rows).toEqual([{ attempts: 16 }]);
});
it('canonicalizes mapped IPv4 and case-normalized email into the same retry budget', async () => {
  const email = randomUUID() + '@example.invalid';
  await fixture.reservations(email, 15);
  expect((await fixture.reserve(email.toUpperCase(), '::ffff:192.0.2.26')).allowed).toBe(false);
  expect((await fixture.reserve(email, '192.0.2.28')).allowed).toBe(true);
  expect((await fixture.reserve('other-' + email)).allowed).toBe(true);
});
it('does not exceed fifteen accepted reservations under a concurrent burst', async () => {
  const email = randomUUID() + '@example.invalid';
  const results = await Promise.all(Array.from({ length: 20 }, () => fixture.reserve(email)));
  expect(results.filter((v) => v.allowed)).toHaveLength(15);
  expect(results.filter((v) => !v.allowed)).toHaveLength(5);
});
it('keeps an active fixed window and resets an actually expired fifteen-minute window', async () => {
  const email = randomUUID() + '@example.invalid';
  await fixture.reservations(email, 15);
  const hash = Buffer.from(await fixture.bucket(email), 'hex');
  const before = await fixture.terminal.seed.database.admin.query(
    'SELECT window_started FROM identity.local_login_attempts WHERE bucket_digest=$1',
    [hash],
  );
  expect((await fixture.reserve(email)).allowed).toBe(false);
  expect(
    (
      await fixture.terminal.seed.database.admin.query(
        'SELECT window_started FROM identity.local_login_attempts WHERE bucket_digest=$1',
        [hash],
      )
    ).rows,
  ).toEqual(before.rows);
  await fixture.terminal.seed.database.admin.query(
    "UPDATE identity.local_login_attempts SET window_started=clock_timestamp()-interval '15 minutes 1 second' WHERE bucket_digest=$1",
    [hash],
  );
  expect((await fixture.reserve(email)).allowed).toBe(true);
  expect(
    (
      await fixture.terminal.seed.database.admin.query(
        'SELECT attempts FROM identity.local_login_attempts WHERE bucket_digest=$1',
        [hash],
      )
    ).rows,
  ).toEqual([{ attempts: 1 }]);
});
it('caps bootstrap allocations at thirty per IP while restore does not spend another allocation', async () => {
  const allocations = await Promise.all(
    Array.from({ length: 30 }, () => fixture.allocate('192.0.2.30')),
  );
  const first = allocations[0];
  if (!first) throw new Error('Missing allocation');
  await expect(fixture.allocate('192.0.2.30')).rejects.toThrow();
  await expect(
    fixture.services.bootstrap.restoreOrAllocate(first.credential, '192.0.2.30'),
  ).resolves.toEqual(first);
  const hash = Buffer.from(hashLocalBootstrapCredential(first.credential), 'hex');
  const row = await fixture.terminal.seed.database.admin.query<{ ttl: number }>(
    'SELECT extract(epoch FROM expires_at-created_at)::int AS ttl FROM identity.local_auth_bootstraps WHERE token_hash=$1',
    [hash],
  );
  expect(row.rows).toEqual([{ ttl: 900 }]);
});
it('refuses consumed bootstrap restore and bounds expired cleanup to one thousand rows', async () => {
  const b = await fixture.allocate();
  await fixture.terminal.seed.database.admin.query(
    'UPDATE identity.local_auth_bootstraps SET consumed_at=clock_timestamp() WHERE token_hash=$1',
    [Buffer.from(hashLocalBootstrapCredential(b.credential), 'hex')],
  );
  await expect(fixture.services.bootstrap.require(b.credential, b.csrfToken)).rejects.toThrow();
  const batch = await capacity.batch('bootstrap', 1001, true);
  await fixture.allocate();
  expect(await capacity.owned('bootstrap', batch, true)).toBe(1);
});
it.each(['bootstrap', 'rates'] as const)(
  'enforces the real one-hundred-thousand %s capacity',
  async (kind) => {
    await capacity.allocate(kind);
    const batch = await capacity.fill(kind, 100000);
    expect(await capacity.owned(kind, batch)).toBeGreaterThan(0);
    await expect(capacity.allocate(kind)).rejects.toThrow();
    expect(await capacity.count(kind)).toBe(100000);
  },
);
it.each(['bootstrap', 'rates'] as const)(
  'uses a fresh post-lock snapshot for the final %s slot',
  async (kind) => {
    const results = await capacity.lastSlot(kind);
    expect(results.filter((v) => v.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((v) => v.status === 'rejected')).toHaveLength(1);
    expect(await capacity.count(kind)).toBe(100000);
  },
);
it('limits rate cleanup to one thousand expired rows and resets the retained row in place', async () => {
  const batch = await capacity.batch('rates', 1001, true);
  await fixture.reserve(randomUUID() + '@example.invalid');
  expect(await capacity.owned('rates', batch, true)).toBe(1);
  const retained = await capacity.firstRate(batch);
  expect((await fixture.reserveDigest(retained)).allowed).toBe(true);
  expect(await capacity.owned('rates', batch)).toBe(1);
  expect(await capacity.owned('rates', batch, true)).toBe(0);
});

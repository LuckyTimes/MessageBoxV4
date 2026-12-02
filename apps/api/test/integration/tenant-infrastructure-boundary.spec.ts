import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  InfrastructureBoundaryFixture,
  publicationBarrier,
} from '../fixtures/tenant-infrastructure-boundary.js';
import { InfrastructureHttpFixture } from '../fixtures/tenant-infrastructure-http.js';

let boundary: InfrastructureBoundaryFixture;
let http: InfrastructureHttpFixture;
beforeAll(async () => {
  boundary = await InfrastructureBoundaryFixture.open();
  try {
    http = await InfrastructureHttpFixture.open(boundary.infra);
  } catch (error: unknown) {
    await boundary.close();
    throw error;
  }
}, 30000);
afterAll(async () => {
  try {
    await http.close();
  } finally {
    await boundary.close();
  }
});
async function seedHttp(accountId?: string) {
  const seeded = await boundary.infra.seed();
  const scenario = accountId ? { ...seeded, accountId } : seeded;
  boundary.infra.change(scenario, { accountId: scenario.accountId });
  await http.register(scenario);
  return scenario;
}
function safeError(body: unknown): object {
  const error = MessageBoxApiError.parse(body).error;
  return { code: error.code, message: error.message };
}

it('actual composed local cookie HTTP resolves own fixture', async () => {
  const a = await seedHttp();
  const result = await http.call(a);
  expect(result.status).toBe(200);
  expect(result.body).toEqual({ accepted: true, provider: 'telegram', accountId: a.accountId });
});
it('foreign account404', async () => {
  const a = await seedHttp();
  const b = await seedHttp(randomUUID());
  expect((await http.call(a, { accountId: b.accountId })).status).toBe(404);
});
it('unknown account404 same body', async () => {
  const a = await seedHttp();
  const b = await seedHttp(randomUUID());
  const foreign = await http.call(a, { accountId: b.accountId });
  const unknown = await http.call(a, { accountId: randomUUID() });
  expect(unknown.status).toBe(404);
  expect(safeError(unknown.body)).toEqual(safeError(foreign.body));
});
it('no auth401', async () => {
  const a = await seedHttp();
  expect((await http.call(null, { accountId: a.accountId })).status).toBe(401);
});
it('explicit foreign bearer no cookie fallback', async () => {
  const a = await seedHttp();
  const result = await http.call(a, { authorization: 'Bearer fixture-untrusted' });
  expect(result.status).toBe(403);
  expect(MessageBoxApiError.parse(result.body).error.code).toBe('ACCESS_DENIED');
});
it('body tenant override deny', async () => {
  const a = await seedHttp();
  expect((await http.call(a, { body: { tenantId: randomUUID() } })).status).toBe(400);
});
it('query actor override deny', async () => {
  const a = await seedHttp();
  expect((await http.call(a, { query: '?actorId=' + randomUUID() })).status).toBe(400);
});
it('nested provider override deny', async () => {
  const a = await seedHttp();
  expect((await http.call(a, { body: { resource: { provider: 'max' } } })).status).toBe(400);
});
it('unsupported verb zero effects', async () => {
  const a = await seedHttp();
  const before = await http.resolutions();
  expect((await http.call(a, { method: 'POST', body: {} })).status).toBe(404);
  expect(await http.resolutions()).toBe(before);
});
it('same names A/B cache independent', async () => {
  const a = await boundary.infra.seed();
  const b = await boundary.infra.seed();
  await boundary.put(a, 'cache', 'a');
  await boundary.put(b, 'cache', 'b');
  expect(await boundary.read(a, 'cache')).toBe('a');
  expect(await boundary.read(b, 'cache')).toBe('b');
});
it('A/B storage write/read/delete isolation', async () => {
  const a = await boundary.infra.seed();
  const b = await boundary.infra.seed();
  await boundary.put(a, 'storage', 'a');
  await boundary.put(b, 'storage', 'b');
  await boundary.remove(a, 'storage');
  expect(await boundary.read(a, 'storage')).toBeNull();
  expect(await boundary.read(b, 'storage')).toBe('b');
});
it('A/B state/cursor isolation', async () => {
  const a = await boundary.infra.seed();
  const b = await boundary.infra.seed();
  await boundary.put(a, 'connector-state', 'state-a');
  await boundary.put(b, 'connector-state', 'state-b');
  await boundary.put(a, 'cursor', 'cursor-a');
  await boundary.put(b, 'cursor', 'cursor-b');
  expect(await boundary.read(a, 'connector-state')).toBe('state-a');
  expect(await boundary.read(b, 'connector-state')).toBe('state-b');
  expect(await boundary.read(a, 'cursor')).toBe('cursor-a');
  expect(await boundary.read(b, 'cursor')).toBe('cursor-b');
});
it('A/B fixture claim isolation', async () => {
  const a = await boundary.infra.seed();
  const b = await boundary.infra.seed();
  expect(await boundary.claim(a, 'fingerprint-a')).toBe('fingerprint-a');
  expect(await boundary.claim(b, 'fingerprint-b')).toBe('fingerprint-b');
  expect(await boundary.claim(a, 'fingerprint-a')).toBe('fingerprint-a');
  await expect(boundary.claim(a, 'different')).rejects.toThrow('FIXTURE_CLAIM_CONFLICT');
});
it('cache hit reauthorized', async () => {
  const a = await boundary.infra.seed();
  await boundary.put(a, 'cache', 'protected');
  expect(await boundary.read(a, 'cache')).toBe('protected');
  const reads = boundary.io.reads;
  await boundary.advance(a, 'disable');
  await expect(boundary.read(a, 'cache')).rejects.toThrow();
  expect(boundary.io.reads).toBe(reads);
});
it('late fill revoke-first zero publication', async () => {
  const a = await boundary.infra.seed();
  const barrier = publicationBarrier();
  const before = boundary.io.writes;
  const filling = boundary.put(a, 'cache', 'stale', barrier);
  await barrier.entered;
  try {
    await boundary.advance(a, 'revoke');
  } finally {
    barrier.release();
  }
  await expect(filling).rejects.toThrow();
  expect(boundary.io.writes).toBe(before);
});
it('late fill suspend-first zero publication', async () => {
  const a = await boundary.infra.seed();
  const barrier = publicationBarrier();
  const before = boundary.io.writes;
  const filling = boundary.put(a, 'cache', 'stale', barrier);
  await barrier.entered;
  try {
    await boundary.advance(a, 'suspend');
  } finally {
    barrier.release();
  }
  await expect(filling).rejects.toThrow();
  expect(boundary.io.writes).toBe(before);
});
it('cache unavailable no fallback', async () => {
  const a = await boundary.infra.seed();
  await boundary.put(a, 'cache', 'protected');
  boundary.io.unavailable = true;
  try {
    await expect(boundary.read(a, 'cache')).rejects.toThrow('FIXTURE_IO_UNAVAILABLE');
  } finally {
    boundary.io.unavailable = false;
  }
});
it('owner unavailable no effect', async () => {
  const a = await boundary.infra.seed();
  const before = boundary.io.writes;
  boundary.infra.unavailable = true;
  try {
    await expect(boundary.put(a, 'storage', 'denied')).rejects.toThrow('FIXTURE_OWNER_UNAVAILABLE');
  } finally {
    boundary.infra.unavailable = false;
  }
  expect(boundary.io.writes).toBe(before);
});
it('stale generation/config zero effect', async () => {
  const a = await boundary.infra.seed();
  const ticket = await boundary.ticket(a, 'storage', 'write');
  const before = boundary.io.writes;
  boundary.infra.change(a, { accountGeneration: 2, configRevision: 2 });
  await expect(
    boundary.effect(ticket, (identity) => boundary.io.write(identity, 'stale')),
  ).rejects.toThrow('FIXTURE_BINDING_CHANGED');
  expect(boundary.io.writes).toBe(before);
});
it('serialized old job tuple no authority', async () => {
  const a = await boundary.infra.seed();
  const identity = await boundary.binding(a, 'job');
  const copied: unknown = JSON.parse(JSON.stringify(identity));
  await boundary.infra.run(a, async (scope) => {
    await expect(boundary.infra.facade.revalidate(scope, copied)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
  });
});
it('job checkpoint revoke denies', async () => {
  const a = await boundary.infra.seed();
  const ticket = await boundary.ticket(a, 'job', 'enqueue');
  const before = boundary.io.writes;
  await boundary.advance(a, 'revoke');
  await expect(
    boundary.effect(ticket, (identity) => boundary.io.claim(identity, 'denied')),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(boundary.io.writes).toBe(before);
});
it('actual I/O traversal encoded separator containment', async () => {
  const a = await boundary.infra.seed();
  const canary = await boundary.io.createCanary();
  boundary.infra.change(a, { localId: '../%2f/%252f/escape-canary.txt' });
  await boundary.put(a, 'storage', 'own object');
  expect(await boundary.read(a, 'storage')).toBe('own object');
  expect(await boundary.io.canaryValue(canary)).toBe('fixture-canary');
});
it('actual I/O symlink escape denies', async () => {
  const a = await boundary.infra.seed();
  const identity = await boundary.binding(a, 'storage');
  const canary = await boundary.io.escapeCanary(identity);
  await expect(boundary.read(a, 'storage')).rejects.toThrow();
  await expect(boundary.put(a, 'storage', 'damage')).rejects.toThrow();
  await expect(boundary.remove(a, 'storage')).rejects.toThrow('FIXTURE_IO_DENIED');
  expect(await boundary.io.canaryValue(canary)).toBe('fixture-canary');
});
it('same binding concurrent resolve deterministic', async () => {
  const a = await boundary.infra.seed();
  const [first, second] = await Promise.all([
    boundary.binding(a, 'storage'),
    boundary.binding(a, 'storage'),
  ]);
  expect(first).toEqual(second);
});

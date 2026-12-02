import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it } from 'vitest';
import {
  openHistoryHttpFixture,
  openHistoryWithoutKeyFixture,
  type HistoryHttpFixture,
} from '../fixtures/history-http.js';
import { rawHistoryGet } from '../fixtures/history-state.js';
let f: HistoryHttpFixture;
beforeAll(async () => {
  f = await openHistoryHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('serves the compiled history route with an empty contact and no implicit business writes', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  const before = await f.state.snapshot(s.tenantId);
  const page = await f.page(await f.get(s, subject.id));
  expect(page).toMatchObject({
    subject_id: subject.id,
    dialog_generation: 7,
    items: [],
    has_more: false,
  });
  expect(page.older_cursor).toBeNull();
  expect(page.newer_cursor).toBeNull();
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('requires a real local cookie and rejects bearer transport even alongside that cookie', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s),
    url = f.endpoint(subject.id);
  await f.error(await fetch(url), 401, 'SESSION_UNAVAILABLE');
  await f.error(
    await fetch(url, {
      headers: { ...f.http.headers(s), authorization: 'Bearer synthetic-unsupported' },
    }),
    403,
    'ACCESS_DENIED',
  );
});
it('rejects a native GET body before invoking history', async () => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  await f.error(
    await rawHistoryGet(f.endpoint(subject.id), f.http.headers(s), '{}'),
    400,
    'VALIDATION_FAILED',
  );
});
it.each([
  'include_calls=0',
  'include_calls=true',
  'include_calls=01',
  'include_calls=',
  'include_calls=1&include_calls=1',
  'include_calls=1&%69nclude_calls=1',
  'include_calls%5B%5D=1',
  'include_calls%5Bx%5D=1',
  'include_calls=1&include_calls%5B%5D=1',
])('rejects raw invalid call selection %s with the canonical specific 422', async (query) => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  await f.error(await f.get(s, subject.id, query), 422, 'INVALID_INCLUDE_CALLS');
});
it.each(['include_calls=1', 'include_calls=%31'])(
  'truthfully reports the absent actual call participant for %s',
  async (query) => {
    const s = await f.seed(),
      subject = await f.seedState.subject(s);
    await f.error(await f.get(s, subject.id, query), 503, 'DEPENDENCY_UNAVAILABLE');
  },
);
it.each([
  'other=1',
  'messenger=email',
  'direction=older',
  'cursor=hc1.invalid',
  'cursor=hc1.invalid&direction=sideways',
  'cursor=&direction=older',
])('strictly validates the history query %s', async (query) => {
  const s = await f.seed(),
    subject = await f.seedState.subject(s);
  await f.error(await f.get(s, subject.id, query), 422, 'VALIDATION_FAILED');
});
it('validates canonical subject identifiers', async () => {
  const s = await f.seed();
  await f.error(await f.get(s, 'not-a-uuid'), 422, 'VALIDATION_FAILED');
  await f.error(await f.get(s, randomUUID()), 404, 'RESOURCE_UNAVAILABLE');
});
it('fails closed without an independent history key even for an empty authorized page', async () => {
  const missing = await openHistoryWithoutKeyFixture();
  try {
    const s = await missing.seed(),
      subject = await missing.seedState.subject(s);
    await missing.error(await missing.get(s, subject.id), 503, 'DEPENDENCY_UNAVAILABLE');
  } finally {
    await missing.close();
  }
}, 15_000);

import { beforeAll, afterAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it.each(['root-extra', 'target-extra', 'missing-source', 'invalid-version'] as const)(
  'rejects strict bind %s before creating target',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s),
      body = f.payload(source, null);
    const patched =
      mode === 'root-extra'
        ? { ...body, tenant_id: s.tenantId }
        : mode === 'target-extra'
          ? {
              ...body,
              target: {
                kind: 'new',
                display_name: 'Synthetic',
                phones: [],
                group_id: s.groupIds[0],
              },
            }
          : mode === 'missing-source'
            ? { ...body, source_subject_id: undefined }
            : { ...body, expected_source_version: '0' };
    const before = await f.state.snapshot(s.tenantId);
    await f.error(await f.post(s, source, patched), 400, 'VALIDATION_FAILED');
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
it('rejects unknown query and JSON non-object target with no effect', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    body = f.payload(source, null),
    before = await f.state.snapshot(s.tenantId);
  const response = await fetch(f.endpoint(source) + '?tenant=' + s.tenantId, {
    method: 'POST',
    headers: f.http.headers(s),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  await f.error(response, 400, 'VALIDATION_FAILED');
  await f.error(await f.post(s, source, { ...body, target: [] }), 400, 'VALIDATION_FAILED');
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('roundtrips nested signed64 phones and fingerprints exact values beyond Number precision', async () => {
  const s = await f.seed({ actorRole: 'manager' }),
    source = await f.seedState.subject(s, { groupId: null }),
    body = f.payload(source, null);
  const raw = JSON.stringify(body).replace(
    '"phones":[]',
    '"phones":{"max":9223372036854775807,"min":-9223372036854775808}',
  );
  const first = await f.raw(s, source, raw),
    text = await first.text();
  expect(first.status).toBe(200);
  expect(text).toContain('"max":9223372036854775807');
  expect(text).toContain('"min":-9223372036854775808');
  const stored = await f.access.database.admin.query<{ phones: string }>(
    'SELECT phones::text AS phones FROM messaging.contacts WHERE tenant_id=$1',
    [s.tenantId],
  );
  expect(stored.rows[0]?.phones).toContain('9223372036854775807');
  const before = await f.state.snapshot(s.tenantId),
    replay = await f.raw(s, source, raw);
  expect(replay.status).toBe(200);
  expect(await replay.text()).toBe(text);
  await f.error(
    await f.raw(s, source, raw.replace('9223372036854775807', '9223372036854775806')),
    409,
    'IDEMPOTENCY_CONFLICT',
  );
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('keeps exact branded raw body capture for escaped nested phones', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s),
    body = f.payload(source, null);
  const raw = JSON.stringify(body).replace(
    '"phones":[]',
    '"phones":{"quoted":"line\\nvalue","nested":[9223372036854775807]}',
  );
  const response = await f.raw(s, source, raw);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain('9223372036854775807');
});
it.each(['csrf', 'origin', 'bearer'] as const)(
  'refuses original mutation %s without contact/history changes',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s),
      body = JSON.stringify(f.payload(source, null));
    const headers: Record<string, string> =
      mode === 'csrf'
        ? { 'x-csrf-token': 'invalid' }
        : mode === 'origin'
          ? { origin: 'https://foreign.invalid' }
          : { authorization: 'Bearer synthetic-disallowed' };
    const before = await f.state.snapshot(s.tenantId),
      response = await f.raw(s, source, body, headers);
    expect([401, 403]).toContain(response.status);
    const error = MessageBoxApiError.parse(await response.json());
    expect(['SESSION_UNAVAILABLE', 'AUTHENTICATION_REQUIRED', 'ACCESS_DENIED']).toContain(
      error.error.code,
    );
    expect(Object.keys(error.error).sort()).toEqual(['code', 'correlationId', 'message']);
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);

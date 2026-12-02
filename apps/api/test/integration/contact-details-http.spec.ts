import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxContactDetailsResponse } from '@app/contracts';
import {
  openContactDetailsHttpFixture,
  type ContactDetailsHttpFixture,
} from '../fixtures/contact-details-http.js';

let fixture: ContactDetailsHttpFixture;
beforeAll(async () => {
  fixture = await openContactDetailsHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
async function error(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  const body = MessageBoxApiError.parse(await response.json());
  expect(body.error.code).toBe(code);
  if (code === 'RESOURCE_UNAVAILABLE') expect(body.error.message).toBe('Resource unavailable.');
}
it('returns strict compiled-route details, safe channel metadata, versions and no read effects without mutation CSRF', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  await fixture.conversation(s, id);
  const before = await fixture.counts(s);
  const response = await fixture.get(s, id);
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('application/json');
  expect(response.headers.get('cache-control')).toBe('no-store');
  const raw = await response.text();
  const body = MessageBoxContactDetailsResponse.parse(JSON.parse(raw));
  expect(body).toMatchObject({
    id,
    display_name: 'HTTP details ' + id,
    subject_version: 7,
    assignment_version: 8,
    dialog_generation: 9,
    responsibility: { state: 'none' },
    history_visibility: {
      policy: 'current-and-historical-v1',
      rule: 'current-subject-and-historical-groups',
    },
  });
  expect(body.conversations).toHaveLength(1);
  expect(body.conversations[0]).toMatchObject({
    external_conversation_id: 'Opaque-External-AbC',
    kind: 'channel',
    identity: { messenger: 'max', external_peer_id: 'Peer-AbC', username: null, phone: '+7' },
  });
  expect(raw).not.toContain('MUST_NOT_LEAK');
  expect(await fixture.counts(s)).toEqual(before);
});
it('canonicalizes uppercase own UUID before the real subject lock and SQL', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  const response = await fixture.get(s, id.toUpperCase());
  expect(response.status).toBe(200);
  expect(MessageBoxContactDetailsResponse.parse(await response.json()).id).toBe(id);
});
it('emits actual stored signed int64 as bare JSON numbers and preserves nested empty PHP containers on GET', async () => {
  const s = await fixture.seed();
  const phones = '[9223372036854775807,-9223372036854775808,{"empty":[]}]';
  const id = await fixture.contact(s, { phones });
  const response = await fixture.get(s, id);
  expect(response.status).toBe(200);
  const raw = await response.text();
  expect(raw).toContain('"phones":' + phones);
  expect(raw).not.toContain('"9223372036854775807"');
  expect(MessageBoxContactDetailsResponse.parse(JSON.parse(raw)).id).toBe(id);
});
it('redacts historical responsibility identifiers while preserving the visible contact', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  const hidden = await fixture.responsibility(s, id, false);
  const response = await fixture.get(s, id);
  expect(response.status).toBe(200);
  const raw = await response.text();
  expect(MessageBoxContactDetailsResponse.parse(JSON.parse(raw)).responsibility).toBeNull();
  expect(raw).not.toContain(hidden.session_id);
  expect(raw).not.toContain(hidden.owner_user_id);
  expect(raw).not.toContain(hidden.group_id);
});
it('uses genuine tenant admin role for the hidden historical group summary', async () => {
  const s = await fixture.seed('tenant_admin');
  const id = await fixture.contact(s);
  const active = await fixture.responsibility(s, id, false);
  const response = await fixture.get(s, id);
  expect(response.status).toBe(200);
  expect(MessageBoxContactDetailsResponse.parse(await response.json()).responsibility).toEqual(
    active,
  );
});
it('returns the readable manager active summary with strict snake case fields', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  const active = await fixture.responsibility(s, id, true);
  const response = await fixture.get(s, id);
  expect(response.status).toBe(200);
  expect(MessageBoxContactDetailsResponse.parse(await response.json()).responsibility).toEqual(
    active,
  );
});
it.each(['missing', 'invalid', 'bearer-with-cookie', 'bearer-only'] as const)(
  'denies %s authentication without details or write effects',
  async (mode) => {
    const s = await fixture.seed();
    const id = await fixture.contact(s);
    const before = await fixture.counts(s);
    const scenario = mode === 'missing' || mode === 'bearer-only' ? undefined : s;
    const headers: Readonly<Record<string, string>> =
      mode === 'invalid'
        ? { cookie: 'mb_session=invalid' }
        : mode.startsWith('bearer')
          ? { authorization: 'Bearer untrusted-integration-purpose' }
          : {};
    await error(
      await fixture.get(scenario, id, headers),
      mode.startsWith('bearer') ? 403 : 401,
      mode.startsWith('bearer') ? 'ACCESS_DENIED' : 'SESSION_UNAVAILABLE',
    );
    expect(await fixture.counts(s)).toEqual(before);
  },
);
it.each(['user', 'membership'] as const)('denies an actually disabled %s', async (change) => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  await fixture.changeIdentity(s, change);
  await error(await fixture.get(s, id), 401, 'SESSION_UNAVAILABLE');
});
it('uses the same resource unavailable response for foreign contact after own positive control', async () => {
  const s = await fixture.seed();
  const foreign = await fixture.seed();
  const id = await fixture.contact(foreign);
  expect((await fixture.get(foreign, id)).status).toBe(200);
  await error(await fixture.get(s, id), 404, 'RESOURCE_UNAVAILABLE');
});
it('uses the same resource unavailable response for a missing valid UUID', async () => {
  await error(await fixture.get(await fixture.seed(), randomUUID()), 404, 'RESOURCE_UNAVAILABLE');
});
it('uses the same resource unavailable response for a current-group-hidden contact', async () => {
  const s = await fixture.seed();
  await error(
    await fixture.get(s, await fixture.contact(s, { visible: false })),
    404,
    'RESOURCE_UNAVAILABLE',
  );
});
it('uses the same resource unavailable response for a noncontact subject', async () => {
  const s = await fixture.seed();
  await error(
    await fixture.get(s, await fixture.contact(s, { kind: 'conversation' })),
    404,
    'RESOURCE_UNAVAILABLE',
  );
});
it('rejects malformed UUID before entering the subject read', async () => {
  const s = await fixture.seed();
  const before = await fixture.counts(s);
  await error(await fixture.get(s, 'not-a-uuid'), 400, 'VALIDATION_FAILED');
  expect(await fixture.counts(s)).toEqual(before);
});
it('rejects extra query authority hints instead of using them as an ingress purpose', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  const before = await fixture.counts(s);
  await error(
    await fixture.get(s, id + '?purpose=full_iframe&tenant_id=foreign'),
    400,
    'VALIDATION_FAILED',
  );
  expect(await fixture.counts(s)).toEqual(before);
});
it('rejects a real JSON GET body with no business effects', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  const before = await fixture.counts(s);
  const response = await fixture.bodyGet(s, id);
  expect(response.status).toBe(400);
  expect(MessageBoxApiError.parse(JSON.parse(response.body)).error.code).toBe('VALIDATION_FAILED');
  expect(await fixture.counts(s)).toEqual(before);
});
it('keeps an actual malformed owning projection dependency error distinct from not found', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  await fixture.conversation(s, id, false);
  const before = await fixture.counts(s);
  await error(await fixture.get(s, id), 503, 'DEPENDENCY_UNAVAILABLE');
  expect(await fixture.counts(s)).toEqual(before);
});
it('denies a fresh request after actual own session revocation following a successful read', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  expect((await fixture.get(s, id)).status).toBe(200);
  await fixture.changeIdentity(s, 'session');
  await error(await fixture.get(s, id), 401, 'SESSION_UNAVAILABLE');
});
it('does not expose a write method on the read-only resource', async () => {
  const s = await fixture.seed();
  const id = await fixture.contact(s);
  const before = await fixture.counts(s);
  const response = await fetch(fixture.http.endpoint + '/' + id, {
    method: 'PUT',
    headers: fixture.http.headers(s),
    body: '{}',
  });
  expect(response.status).toBe(404);
  expect(await fixture.counts(s)).toEqual(before);
});

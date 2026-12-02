import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxContactListResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalSessionResponse,
} from '@app/contracts';
import type { CheckedAccessReadPlan } from '#modules/access';
import {
  openContactsHttpFixture,
  type ContactsHttpFixture,
  type ContactsHttpScenario,
} from '../fixtures/contacts-http.js';

let fixture: ContactsHttpFixture;
beforeAll(async () => {
  fixture = await openContactsHttpFixture();
});
afterAll(async () => {
  await fixture.close();
});
function cookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const selected = values[0]?.split(';')[0];
  if (!selected || values.length !== 1) throw new Error('Missing unique synthetic cookie');
  return selected;
}
async function loginTarget(s: ContactsHttpScenario): Promise<string> {
  const bootstrap = await fetch(fixture.origin + '/api/v1/auth/bootstrap');
  const anonymous = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
  const response = await fetch(fixture.origin + '/api/v1/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://contacts.example.invalid',
      cookie: cookie(bootstrap, 'mb_auth_bootstrap'),
      'x-csrf-token': anonymous.csrfToken,
    },
    body: JSON.stringify({
      tenantId: s.tenantId,
      email: s.targetId + '@example.invalid',
      password: 'synthetic-access-password',
    }),
  });
  if (response.status !== 200) throw new Error('Second actor public login failed');
  const session = MessageBoxLocalSessionResponse.parse(await response.json());
  if (session.state !== 'authenticated') throw new Error('Second actor not authenticated');
  return cookie(response, 'mb_session');
}
async function seedComparableTenant(s: ContactsHttpScenario): Promise<void> {
  await fixture.access.database.admin.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
    [randomUUID(), s.tenantId, s.targetId],
  );
  await fixture.access.database.admin.query(
    `WITH inserted AS (
      INSERT INTO messaging.subjects(id,tenant_id,kind,display_name)
      SELECT gen_random_uuid(),$1,'contact','Actor contact '||lpad(n::text,3,'0')
      FROM generate_series(1,51) n RETURNING id,tenant_id
    ) INSERT INTO messaging.contacts(id,tenant_id,phones)
      SELECT id,tenant_id,'[]'::jsonb FROM inserted`,
    [s.tenantId],
  );
}
async function actualFacts(header: string): Promise<CheckedAccessReadPlan> {
  const prefix = 'mb_session=';
  if (!header.startsWith(prefix)) throw new Error('Unexpected synthetic cookie shape');
  const services = fixture.access.services;
  const proof = await services.authentication.verifyCookie(header.slice(prefix.length));
  const binding = services.authentication.resolve(proof);
  return services.runner.run(
    {
      admission: proof,
      operationId: randomUUID(),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: binding.tenantId,
          resourceId: binding.tenantId,
          mode: 'shared',
        },
      ],
    },
    async (scope) => {
      const context = await services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const plan = await services.read.create(scope, context);
      return services.read.revalidate(scope, plan);
    },
  );
}
async function page(header: string, continuation?: string): Promise<MessageBoxContactListResponse> {
  const suffix = continuation === undefined ? '' : '?cursor=' + encodeURIComponent(continuation);
  const response = await fetch(fixture.endpoint + suffix, { headers: { cookie: header } });
  expect(response.status).toBe(200);
  return MessageBoxContactListResponse.parse(await response.json());
}
it('binds a real opaque continuation to its cookie actor inside the same tenant even when role groups and current counters match', async () => {
  const s = await fixture.seed({ role: 'tenant_admin', actorOwner: false, targetOwner: false });
  await seedComparableTenant(s);
  const secondCookie = await loginTarget(s);
  const factsA = await actualFacts(s.cookie);
  const factsB = await actualFacts(secondCookie);
  expect(factsA.actorUserId).toBe(s.actorId);
  expect(factsB.actorUserId).toBe(s.targetId);
  expect(factsA.isTenantAdmin).toBe(true);
  expect({ ...factsA, actorUserId: factsB.actorUserId }).toEqual(factsB);
  const firstA = await page(s.cookie);
  const firstB = await page(secondCookie);
  expect(firstA.items).toHaveLength(50);
  expect(firstB.items).toEqual(firstA.items);
  const tokenA = firstA.next_cursor;
  const tokenB = firstB.next_cursor;
  if (!tokenA || !tokenB) throw new Error('Missing positive own actor continuations');
  const crossed = await fetch(fixture.endpoint + '?cursor=' + encodeURIComponent(tokenA), {
    headers: { cookie: secondCookie },
  });
  expect(crossed.status).toBe(409);
  expect(MessageBoxApiError.parse(await crossed.json()).error.code).toBe('CURSOR_EXPIRED');
  const nextA = await page(s.cookie, tokenA);
  const nextB = await page(secondCookie, tokenB);
  expect(nextA.items).toHaveLength(1);
  expect(nextB.items).toEqual(nextA.items);
  expect(nextA.next_cursor).toBeNull();
  expect(nextB.next_cursor).toBeNull();
  expect(await page(s.cookie, tokenA)).toEqual(nextA);
});

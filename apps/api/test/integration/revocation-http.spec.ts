import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxCurrentRevocationResponse } from '@app/contracts';
import {
  openRevocationHttpFixture,
  type RevocationHttpFixture,
} from '../fixtures/revocation-http.js';
import {
  activationFirst,
  committed,
  denied,
  bumped,
  selfBaseline,
  revocationFirst,
  roleScenario,
} from '../fixtures/revocation-http-auth.js';

import { poststateFault, finalCsrfFault } from '../fixtures/revocation-faults.js';

let fixture: RevocationHttpFixture;
beforeAll(async () => {
  fixture = await openRevocationHttpFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
  await writeFile(
    new URL(
      '../../../../.cache/messagebox-v4/MB4-029/resume-20261112/D-events-' + randomUUID() + '.json',
      import.meta.url,
    ),
    JSON.stringify(fixture.events, null, 2) + '\n',
    { flag: 'wx' },
  );
}, 30000);
function command(userId: string, expectedConfigVersion = '1') {
  return { userId, expectedConfigVersion };
}

it.each(['manager', 'supervisor'] as const)(
  'exposes only current %s own Identity version without directory authority',
  async (role) => {
    const s = await roleScenario(fixture, role);
    await fixture.access.database.admin.query(
      'UPDATE access.user_send_policies SET config_version=77 WHERE tenant_id=$1 AND user_id=$2',
      [s.tenantId, s.actorId],
    );
    const response = await fixture.get(s);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(MessageBoxCurrentRevocationResponse.parse(await response.json())).toEqual({
      userId: s.actorId,
      configVersion: '1',
    });
    expect((await fixture.directory(s)).status).toBe(403);
    expect((await fixture.get(s, '?userId=' + randomUUID())).status).toBe(400);
  },
);
it.each([
  ['tenant_admin', { role: 'tenant_admin', actorOwner: true, targetOwner: false }],
  ['manager', { role: 'manager', actorOwner: false, targetOwner: true }],
] as const)(
  'revokes uppercase own %s ID and all old sessions while preserving password and owner fields',
  async (role, options) => {
    const s = await fixture.seed(options);
    const other = await fixture.login(s);
    const before = await selfBaseline(fixture, s, role);
    const version = (BigInt(before.configVersion) + 1n).toString();
    const response = await fixture.post(s, command(s.actorId.toUpperCase(), before.configVersion));
    expect(response.headers.getSetCookie()).toEqual([
      'mb_session=; Path=/api/v1; HttpOnly; SameSite=Lax; Secure; Max-Age=0',
    ]);
    await committed(response, s.actorId, version);
    const after = await fixture.state(s);
    bumped(before, after);
    expect(after.role).toBe(role);
    expect((await fixture.get(s)).status).toBe(401);
    expect((await fixture.get(other)).status).toBe(401);
    expect(
      MessageBoxCurrentRevocationResponse.parse(
        await (await fixture.get(await fixture.login(s))).json(),
      ),
    ).toEqual({ userId: s.actorId, configVersion: version });
  },
);
it('revokes only an authorized same-tenant target while actor and B remain valid', async () => {
  const s = await fixture.seed({ targetOwner: false });
  const target = await fixture.login(s, s.targetId);
  const foreign = await fixture.seed();
  const before = await fixture.state(target);
  const actorBefore = await fixture.state(s);
  const foreignBefore = await fixture.state(foreign);
  const response = await fixture.post(s, command(target.actorId));
  expect(response.headers.getSetCookie()).toEqual([]);
  await committed(response, target.actorId);
  bumped(before, await fixture.state(target));
  expect(await fixture.state(s)).toEqual(actorBefore);
  expect(await fixture.state(foreign)).toEqual(foreignBefore);
  expect((await fixture.get(target)).status).toBe(401);
  expect((await fixture.get(s)).status).toBe(200);
  expect((await fixture.get(foreign)).status).toBe(200);
});
it('keeps owner and foreign or missing targets indistinct to an ineligible administrator', async () => {
  const s = await fixture.seed({ actorOwner: false, targetOwner: true });
  const foreign = await fixture.seed();
  const before = await fixture.state(s, s.targetId);
  await denied(await fixture.post(s, command(s.targetId)), 403, 'ACCESS_DENIED');
  const foreignError = await denied(
    await fixture.post(s, command(foreign.actorId)),
    403,
    'ACCESS_DENIED',
  );
  const missingError = await denied(
    await fixture.post(s, command(randomUUID())),
    403,
    'ACCESS_DENIED',
  );
  expect(foreignError).toEqual(missingError);
  expect(await fixture.state(s, s.targetId)).toEqual(before);
});
it('rejects bearer shadowing, missing cookie and browser-selected authority fields', async () => {
  const s = await fixture.seed();
  const before = await fixture.state(s);
  await denied(
    await fixture.post(s, command(s.actorId), { authorization: 'Bearer invalid' }),
    403,
    'ACCESS_DENIED',
  );
  await denied(
    await fixture.post(s, command(s.actorId), { cookie: undefined }),
    401,
    'SESSION_UNAVAILABLE',
  );
  await denied(
    await fixture.post(s, { ...command(s.actorId), role: 'tenant_admin', tenantId: randomUUID() }),
    400,
    'VALIDATION_FAILED',
  );
  expect(await fixture.state(s)).toEqual(before);
});
it('rejects missing or another session CSRF without committing revocation', async () => {
  const s = await fixture.seed();
  const other = await fixture.login(s);
  const before = await fixture.state(s);
  await denied(
    await fixture.post(s, command(s.actorId), { 'x-csrf-token': undefined }),
    403,
    'ACCESS_DENIED',
  );
  await denied(
    await fixture.post(s, command(s.actorId), { 'x-csrf-token': other.csrf }),
    403,
    'ACCESS_DENIED',
  );
  expect(await fixture.state(s)).toEqual(before);
});
it('rejects a wrong Origin without clearing the current session cookie', async () => {
  const s = await fixture.seed();
  const before = await fixture.state(s);
  const response = await fixture.post(s, command(s.actorId), {
    origin: 'https://foreign.example.invalid',
  });
  expect(response.headers.getSetCookie()).toEqual([]);
  await denied(response, 403, 'ACCESS_DENIED');
  expect(await fixture.state(s)).toEqual(before);
});
it('uses Identity CAS so stale and duplicate parallel requests cannot revoke later versions', async () => {
  const s = await fixture.seed();
  const before = await fixture.state(s, s.targetId);
  await denied(await fixture.post(s, command(s.targetId, '2')), 409, 'VERSION_CONFLICT');
  const [left, right] = await Promise.all([
    fixture.post(s, command(s.targetId)),
    fixture.post(s, command(s.targetId)),
  ]);
  expect([left.status, right.status].sort()).toEqual([200, 409]);
  await left.body?.cancel();
  await right.body?.cancel();
  bumped(before, await fixture.state(s, s.targetId));
});
it('commits activation before an actually blocked revoke and then denies the old session', async () => {
  const s = await fixture.seed();
  const result = await activationFirst(fixture, s);
  expect(result.blocked).toBe(false);
  await committed(result.revocation, s.actorId);
  expect((await fixture.loginOutcome(result.login, result.sessionId)).sessionId).toBe(
    result.sessionId,
  );
  expect(await fixture.session(s, result.sessionId)).toMatchObject({
    authRevision: '1',
    revoked: false,
  });
  expect((await fixture.state(s)).authRevision).toBe('2');
  expect((await fixture.get(s)).status).toBe(401);
}, 15000);
it('rejects an old prepared password proof when revoke commits first but permits a fresh login', async () => {
  const s = await fixture.seed();
  const result = await revocationFirst(fixture, s);
  await committed(result.revocation, s.actorId);
  await denied(result.login, 403, 'ACCESS_DENIED');
  expect(await fixture.sessionCount(s)).toBe(result.sessionsBefore);
  const fresh = await fixture.login(s);
  expect((await fixture.get(fresh)).status).toBe(200);
  expect(await fixture.session(fresh)).toMatchObject({ authRevision: '2', revoked: false });
}, 15000);
it('rolls back real poststate-sql failure and permits an unarmed stable-version retry', async () => {
  await poststateFault(fixture);
});
it.each([['audit-sql', 'audit-savepoint-entered']] as const)(
  'rolls back real %s failure and permits an unarmed stable-version retry',
  async (mode, stage) => {
    const s = await fixture.seed();
    const before = await fixture.state(s);
    await fixture.arm(mode, s);
    const observed = fixture.marker(stage);
    const response = await fixture.post(s, command(s.actorId));
    await observed;
    await denied(response, 503, 'DEPENDENCY_UNAVAILABLE');
    expect(await fixture.state(s)).toEqual(before);
    expect((await fixture.get(s)).status).toBe(200);
    await committed(await fixture.post(s, command(s.actorId)), s.actorId);
  },
);
it('requires original stored CSRF at the shared name-only final receipt boundary', async () => {
  await finalCsrfFault(fixture);
}, 10000);
it('requires actual database-clock session expiry at the final awaited receipt boundary', async () => {
  const s = await fixture.seed();
  const before = await fixture.state(s);
  const expiry = await fixture.expireSoon(s);
  await fixture.arm('final-expiry', s);
  const entered = fixture.marker('final-receipt-ready');
  const pending = fixture.post(s, command(s.actorId));
  try {
    await entered;
    await fixture.waitForExpiry(expiry);
  } finally {
    await fixture.release();
  }
  await denied(await pending, 401, 'SESSION_UNAVAILABLE');
  expect(await fixture.state(s)).toEqual(before);
  expect(await fixture.session(s)).toMatchObject({
    authRevision: '1',
    rowVersion: '1',
    revoked: false,
    expired: true,
  });
}, 10000);
it('keeps committed revocation after same-database child restart and rejects stale replay after fresh login', async () => {
  const s = await fixture.seed();
  await committed(await fixture.post(s, command(s.actorId)), s.actorId);
  const before = await fixture.state(s);
  await fixture.restart();
  expect((await fixture.get(s)).status).toBe(401);
  const fresh = await fixture.login(s);
  expect(
    MessageBoxCurrentRevocationResponse.parse(await (await fixture.get(fresh)).json()),
  ).toEqual({ userId: s.actorId, configVersion: '2' });
  await denied(await fixture.post(fresh, command(s.actorId)), 409, 'VERSION_CONFLICT');
  expect(await fixture.state(s)).toEqual(before);
  expect((await fixture.get(fresh)).status).toBe(200);
}, 15000);

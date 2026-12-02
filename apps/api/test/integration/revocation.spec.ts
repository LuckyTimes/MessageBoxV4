import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxCurrentAccessResponse } from '@app/contracts';
import { openRevocationFixture, type RevocationFixture } from '../fixtures/revocation.js';

let fixture: RevocationFixture;
beforeAll(async () => {
  fixture = await openRevocationFixture();
}, 30000);
afterAll(async () => {
  await fixture.close();
  await writeFile(
    new URL(
      '../../../../.cache/messagebox-v4/MB4-029/resume-20261112/core-events-' +
        randomUUID() +
        '.json',
      import.meta.url,
    ),
    JSON.stringify(fixture.events, null, 2) + '\n',
    { flag: 'wx' },
  );
});

it('captures and checks current local authority and serves the real current-access route', async () => {
  const scenario = await fixture.seed();
  await fixture.run(scenario, async (scope, proof) => {
    const continuation = await fixture.facade.capture(
      scope,
      { kind: 'local_cookie', proof },
      'http_read',
    );
    const current = await fixture.facade.checkpoint(scope, continuation, 'http_read');
    expect(current).toMatchObject({
      tenantId: scenario.tenantId,
      actorUserId: scenario.actorId,
      authKind: 'local_cookie',
      lifecycleRevision: 1,
      authRevision: 1n,
      accessRevision: 1,
    });
    expect(Object.isFrozen(current)).toBe(true);
    expect(Object.keys(continuation)).toEqual([]);
  });
  const response = await fixture.current(scenario);
  expect(response.status).toBe(200);
  expect(MessageBoxCurrentAccessResponse.parse(await response.json()).accessRevision).toBe(1);
});
it('checks the same process-local continuation in a new genuine scope for the same actor', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario, 'job_dispatch');
  expect((await fixture.checkpoint(scenario, continuation, 'job_dispatch')).actorUserId).toBe(
    scenario.actorId,
  );
});
it('rejects reconstructed and copied continuations without admitting their visible fields', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await expect(fixture.checkpoint(scenario, { ...continuation })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  await expect(
    fixture.checkpoint(scenario, { tenantId: scenario.tenantId, actorUserId: scenario.actorId }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('rejects a genuine continuation presented to another facade instance', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.run(scenario, async (scope) => {
    await expect(
      fixture.newFacade().checkpoint(scope, continuation, 'http_read'),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
});
it('rejects a genuine continuation in a foreign tenant and actor scope', async () => {
  const scenario = await fixture.seed();
  const foreign = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await expect(fixture.checkpoint(foreign, continuation)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('rejects copied and closed transaction scopes while preserving opaque admission', async () => {
  const scenario = await fixture.seed();
  const saved = await fixture.run(scenario, async (scope, proof) => {
    const continuation = await fixture.facade.capture(
      scope,
      { kind: 'local_cookie', proof },
      'http_read',
    );
    await expect(
      fixture.facade.checkpoint({ ...scope }, continuation, 'http_read'),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    return {
      scope,
      continuation: await fixture.facade.capture(
        scope,
        { kind: 'local_cookie', proof },
        'http_read',
      ),
    };
  });
  await expect(
    fixture.facade.checkpoint(saved.scope, saved.continuation, 'http_read'),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('denies use-class substitution and retires the failed continuation', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario, 'subscription');
  await expect(fixture.checkpoint(scenario, continuation, 'media')).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  await expect(fixture.checkpoint(scenario, continuation, 'subscription')).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('keeps explicit retirement terminal and idempotent', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  fixture.facade.retire(continuation);
  fixture.facade.retire(continuation);
  fixture.facade.retire(null);
  await expect(fixture.checkpoint(scenario, continuation)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('denies the logged-out original proof while an independent same-user session remains valid', async () => {
  const scenario = await fixture.seed();
  const otherSession = await fixture.login(scenario);
  const continuation = await fixture.capture(scenario);
  const logout = await fixture.logout(scenario);
  expect(logout.status).toBe(200);
  expect(await logout.json()).toEqual({ state: 'anonymous', revocation: 'confirmed' });
  expect((await fixture.current(otherSession)).status).toBe(200);
  await expect(fixture.checkpoint(otherSession, continuation)).rejects.toMatchObject({
    code: 'SESSION_UNAVAILABLE',
  });
});
it('rejects an original credential revision even under a fresh current-session admission', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.change(
    scenario,
    'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE tenant_id=$1',
  );
  const current = await fixture.login(scenario);
  await expect(fixture.checkpoint(current, continuation)).rejects.toMatchObject({
    code: 'SESSION_UNAVAILABLE',
  });
});
it('does not revive the captured proof after user and membership disable then enable', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.change(
    scenario,
    'UPDATE identity.memberships SET enabled=false,auth_revision=auth_revision+1,membership_revision=membership_revision+1 WHERE tenant_id=$1',
  );
  await fixture.change(scenario, 'UPDATE identity.users SET enabled=false WHERE tenant_id=$1');
  expect((await fixture.current(scenario)).status).toBe(401);
  await fixture.change(scenario, 'UPDATE identity.users SET enabled=true WHERE tenant_id=$1');
  await fixture.change(
    scenario,
    'UPDATE identity.memberships SET enabled=true,membership_revision=membership_revision+1 WHERE tenant_id=$1',
  );
  const current = await fixture.login(scenario);
  await expect(fixture.checkpoint(current, continuation)).rejects.toMatchObject({
    code: 'SESSION_UNAVAILABLE',
  });
});
it('rejects an old membership proof after a current role and membership revision change', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.change(
    scenario,
    "UPDATE identity.memberships SET role='manager',has_owner_grant=false,membership_revision=membership_revision+1 WHERE tenant_id=$1 AND user_id=$2",
    [scenario.actorId],
  );
  const current = await fixture.login(scenario);
  await expect(fixture.checkpoint(current, continuation)).rejects.toMatchObject({
    code: 'SESSION_UNAVAILABLE',
  });
});
it('rejects an old access revision without changing local cookie authority', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.change(
    scenario,
    'UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1',
  );
  await expect(fixture.checkpoint(scenario, continuation)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('rejects an old Access config version without treating it as an authentication revision', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.change(
    scenario,
    'UPDATE access.user_send_policies SET config_version=config_version+1 WHERE tenant_id=$1',
  );
  await expect(fixture.checkpoint(scenario, continuation)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('does not revive a continuation after workspace suspension and resumption', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  await fixture.change(
    scenario,
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
  );
  expect((await fixture.current(scenario)).status).not.toBe(200);
  await fixture.change(
    scenario,
    "UPDATE workspaces.workspaces SET state='active',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
  );
  expect((await fixture.current(scenario)).status).toBe(200);
  await expect(fixture.checkpoint(scenario, continuation)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('fails closed for missing authoritative policy, actual SQL failure and unsupported purposes', async () => {
  const scenario = await fixture.seed();
  await expect(
    fixture.run(scenario, (scope, proof) =>
      fixture.faultFacade().capture(scope, { kind: 'local_cookie', proof }, 'http_read'),
    ),
  ).rejects.toBeInstanceOf(Error);
  await fixture.run(scenario, async (scope, proof) => {
    await expect(
      fixture.facade.capture(scope, { kind: 'dialog_iframe', proof }, 'http_read'),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    await expect(
      fixture.facade.capture(scope, { kind: 'full_iframe', proof }, 'http_read'),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });
  await fixture.change(scenario, 'DELETE FROM access.user_send_policies WHERE tenant_id=$1');
  await expect(fixture.capture(scenario)).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
});
it('linearizes a checked read before an actually blocked exclusive revoke', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  expect(await fixture.race(scenario, continuation, 'read')).toEqual({
    events: ['read:1', 'revoke'],
    held: 'fulfilled',
    queued: 'fulfilled',
    code: null,
  });
  await expect(fixture.checkpoint(scenario, continuation)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('rejects a late checkpoint when exclusive revoke wins and denies actual HTTP after logout', async () => {
  const scenario = await fixture.seed();
  const continuation = await fixture.capture(scenario);
  expect(await fixture.race(scenario, continuation, 'revoke')).toEqual({
    events: ['revoke'],
    held: 'fulfilled',
    queued: 'rejected',
    code: 'ACCESS_DENIED',
  });
  const logout = await fixture.logout(scenario);
  expect(logout.status).toBe(200);
  expect(await logout.json()).toEqual({ state: 'anonymous', revocation: 'confirmed' });
  expect((await fixture.current(scenario)).status).toBe(401);
});

import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  MessageBoxDialogCurrentResponse,
  MessageBoxDialogExchangeResponse,
  MessageBoxDialogLaunchResponse,
  MessageBoxIntegrationSecretResponse,
  MessageBoxUserGroupPolicyResponse,
} from '@app/contracts';
import {
  openContactsHttpFixture,
  type ContactsHttpFixture,
  type ContactsHttpScenario,
} from '../fixtures/contacts-http.js';
import { UserPolicyState } from '../fixtures/user-group-policy-state.js';
import { SessionFixtureState } from '../fixtures/session-state.js';

const origin = 'https://contacts.example.invalid';
const parentOrigin = 'https://parent.example.invalid';
const headers = { origin, 'content-type': 'application/json' };

async function configure(fixture: ContactsHttpFixture, owner: ContactsHttpScenario) {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const id = randomUUID();
  const url = fixture.origin + '/api/v1/integrations';
  const config = {
    name: 'Synthetic dialog',
    issuer: 'https://issuer.example.invalid',
    dialogAudience: 'dialog',
    cabinetAudience: 'cabinet',
    logoutMode: 'backchannel',
    keys: [{ id: 'key', publicKey: keys.publicKey.export({ type: 'spki', format: 'pem' }) }],
    origins: [parentOrigin],
  };
  const write = (method: string, suffix: string, body: object) =>
    fetch(url + suffix, { method, headers: fixture.headers(owner), body: JSON.stringify(body) });
  const created = await write('POST', '', { id, config });
  expect(created.status).toBe(201);
  const { secret } = MessageBoxIntegrationSecretResponse.parse(await created.json());
  const enabled = await write('PATCH', '/' + id, { expectedRevision: 1, enabled: true, config });
  expect(enabled.status).toBe(200);
  const sub = 'synthetic-manager';
  const mapped = await write('PUT', '/' + id + '/mappings/' + randomUUID(), {
    expectedRevision: 2,
    subject: sub,
    userId: owner.targetId,
    enabled: true,
  });
  expect(mapped.status).toBe(200);
  return async (subjectId: string) => {
    const iat = Math.floor(Date.now() / 1000);
    const claims = { iss: config.issuer, aud: config.dialogAudience, sub, iat, exp: iat + 240 };
    const parts = [{ alg: 'RS256', kid: 'key' }, claims]
      .map((value) => Buffer.from(JSON.stringify(value)).toString('base64url'))
      .join('.');
    const assertion =
      parts + '.' + sign('RSA-SHA256', Buffer.from(parts), keys.privateKey).toString('base64url');
    const authorization = 'Integration mbi1.' + [owner.tenantId, id, secret].join('.');
    const response = await fetch(fixture.origin + '/api/v1/dialog-embed/launch', {
      method: 'POST',
      headers: { ...headers, authorization },
      body: JSON.stringify({ assertion, parentOrigin, subjectId }),
    });
    expect(response.status).toBe(201);
    return MessageBoxDialogLaunchResponse.parse(await response.json());
  };
}

async function replaceGroups(
  fixture: ContactsHttpFixture,
  owner: ContactsHttpScenario,
  groupIds: readonly string[],
) {
  const url = fixture.origin + '/api/v1/memberships/' + owner.targetId;
  const init = { headers: fixture.headers(owner) };
  const before = await fetch(url + '/group-policy', init);
  expect(before.status).toBe(200);
  const policy = MessageBoxUserGroupPolicyResponse.parse(await before.json());
  const update = await fetch(url + '/groups', {
    ...init,
    method: 'PUT',
    body: JSON.stringify({
      expectedIdentityConfigVersion: policy.identityConfigVersion,
      expectedAccessConfigVersion: policy.accessConfigVersion,
      groupIds,
    }),
  });
  expect(update.status).toBe(200);
  const after = MessageBoxUserGroupPolicyResponse.parse(await update.json());
  expect(after.groupIds).toEqual(groupIds);
  expect(after.accessConfigVersion).toBe(policy.accessConfigVersion + 1);
}

it('keeps a dialog bearer and unused code revoked after the same group returns without an intervening read', async () => {
  const fixture = await openContactsHttpFixture();
  const policy = new UserPolicyState(fixture.access);
  const admin = fixture.access.database.admin;
  try {
    const owner = await fixture.seed({ targetOwner: false });
    const seed = await policy.seed(owner, { targetRole: 'manager' });
    const subject = await new SessionFixtureState(admin).subject({ ...seed, csrf: owner.csrf });
    const launch = await configure(fixture, owner);
    const base = fixture.origin + '/api/v1/dialog-embed/';
    const exchange = ({ reference, code }: { reference: string; code: string }) =>
      fetch(base + 'exchange', {
        method: 'POST',
        headers,
        body: JSON.stringify({ reference, code }),
      });
    const open = async () => {
      const reply = await exchange(await launch(subject.id));
      expect(reply.status).toBe(200);
      const { bearer } = MessageBoxDialogExchangeResponse.parse(await reply.json());
      return () =>
        fetch(base + 'current', {
          headers: {
            origin,
            authorization: 'Bearer ' + bearer,
            'sec-fetch-site': 'same-origin',
            'sec-fetch-mode': 'cors',
            'sec-fetch-dest': 'empty',
          },
        });
    };
    const previous = await open();
    const pending = await launch(subject.id);
    expect((await previous()).status).toBe(200);
    await replaceGroups(fixture, owner, []);
    await replaceGroups(fixture, owner, [subject.groupId]);

    expect((await previous()).status).toBe(403);
    expect((await exchange(pending)).status).toBe(403);
    const current = await open();
    const fresh = await current();
    expect(fresh.status).toBe(200);
    expect(MessageBoxDialogCurrentResponse.parse(await fresh.json())).toMatchObject({
      subjectId: subject.id,
      scopeRevision: 1,
    });
    expect((await previous()).status).toBe(403);
  } finally {
    try {
      const ids = [fixture.access.trackedTenantIds];
      await admin.query(
        'DELETE FROM integrations.dialog_launches WHERE tenant_id=ANY($1::uuid[])',
        ids,
      );
      await admin.query(
        'DELETE FROM integrations.change_intents WHERE tenant_id=ANY($1::uuid[])',
        ids,
      );
      await admin.query('DELETE FROM integrations.mappings WHERE tenant_id=ANY($1::uuid[])', ids);
      await admin.query(
        'DELETE FROM integrations.configurations WHERE tenant_id=ANY($1::uuid[])',
        ids,
      );
      await admin.query('DELETE FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])', ids);
      await policy.cleanup();
    } finally {
      await fixture.close();
    }
  }
}, 60000);

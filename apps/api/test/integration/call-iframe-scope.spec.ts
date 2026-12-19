import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import {
  MessageBoxCabinetExchangeResponse,
  MessageBoxCallListResponse,
  MessageBoxCallResponse,
  MessageBoxDialogExchangeResponse,
} from '@app/contracts';
import { CallProvider } from '../../src/modules/calls/application/call-control-ports.js';
import {
  saveResolveDialog,
  seedResolve,
  type ResolveScenario,
} from '../fixtures/conversation-resolve.js';
import {
  bootResolveHttp,
  publicOrigin,
  resolveHttpHeaders,
  type ResolveHttpFixture,
} from '../fixtures/conversation-resolve-http.js';
import {
  openProviderAccountsFixture,
  type ProviderAccountsFixture,
} from '../fixtures/provider-accounts.js';
import { SessionFixtureState } from '../fixtures/session-state.js';

const route = '/api/v1/calls/control';
const revision = 'x-messagebox-scope-revision';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

async function issue(
  accounts: ProviderAccountsFixture,
  http: ResolveHttpFixture,
  scenario: ResolveScenario,
  input: { subjectId: string; dialog: boolean },
) {
  const { tenantId, actorId, membershipId } = scenario.actor;
  const { admin } = accounts.access.database;
  const id = randomUUID(),
    integrationId = randomUUID(),
    mappingId = randomUUID();
  const code = [
    input.dialog ? 'mbdc1' : 'mbc1',
    tenantId,
    id,
    randomBytes(32).toString('base64url'),
  ].join('.');
  const expiresAt = new Date(Date.now() + 120000).toISOString();
  const parentOrigin = 'https://parent.example.invalid';
  const state = {
    id,
    tenantId,
    integrationId,
    mappingId,
    userId: actorId,
    integrationRevision: 1,
    mappingRevision: 1,
    subject: 'calls-fixture',
    parentOrigin,
    codeHash: digest(code),
    tokenHash: null,
    expiresAt,
    assertionExpiresAt: expiresAt,
    consumed: false,
    revoked: false,
    local: {
      membershipId,
      membershipRevision: '1',
      credentialRevision: '1',
      authRevision: '1',
      lifecycleRevision: 1,
      role: 'manager',
    },
  };
  await admin.query(
    'INSERT INTO integrations.configurations(id,tenant_id,config,enabled,revision,token_hash) VALUES($1,$2,$3,true,1,$4)',
    [
      integrationId,
      tenantId,
      {
        name: id,
        issuer: id,
        cabinetAudience: 'cabinet',
        dialogAudience: 'dialog',
        keys: [],
        origins: [parentOrigin],
        logoutMode: 'bounded',
      },
      digest(randomUUID()),
    ],
  );
  await admin.query(
    'INSERT INTO integrations.mappings(id,tenant_id,integration_id,subject,user_id,enabled,revision) VALUES($1,$2,$3,$4,$5,true,1)',
    [mappingId, tenantId, integrationId, state.subject, actorId],
  );
  const headers = new Headers({ origin: publicOrigin, 'content-type': 'application/json' });
  const body = { reference: id, code };
  if (input.dialog) {
    await admin.query(
      'INSERT INTO integrations.dialog_launches(id,tenant_id,integration_id,code_hash,payload,expires_at) VALUES($1,$2,$3,$4,$5,$6)',
      [
        id,
        tenantId,
        integrationId,
        state.codeHash,
        { ...state, subjectId: input.subjectId, scopeRevision: 1, accessConfigVersion: 1 },
        expiresAt,
      ],
    );
    const exchanged = await http.post('/api/v1/dialog-embed/exchange', headers, body);
    expect(exchanged.status).toBe(200);
    const session = MessageBoxDialogExchangeResponse.parse(exchanged.body);
    headers.set('authorization', 'Bearer ' + session.bearer);
    headers.set(revision, String(session.scopeRevision));
  } else {
    const cabinet = {
      ...state,
      jtiHash: digest(id),
      externalHash: digest(randomUUID()),
      lineageId: id,
      lineageGeneration: 1,
      predecessorId: null,
    };
    await admin.query(
      'INSERT INTO integrations.cabinet_launches(id,tenant_id,integration_id,code_hash,payload,expires_at,jti_hash,external_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [
        id,
        tenantId,
        integrationId,
        state.codeHash,
        cabinet,
        expiresAt,
        cabinet.jtiHash,
        cabinet.externalHash,
      ],
    );
    const exchanged = await http.post('/api/v1/cabinet-sso/exchange', headers, body);
    expect(exchanged.status).toBe(200);
    headers.set(
      'authorization',
      'Bearer ' + MessageBoxCabinetExchangeResponse.parse(exchanged.body).bearer,
    );
  }
  return { headers, id };
}

it.each(['dialog', 'cabinet'])(
  'binds %s call control to its own admission through replay and revoke',
  async (entry) => {
    const accounts = await openProviderAccountsFixture();
    const { admin, runtimeUrl } = accounts.access.database;
    const sessions = new SessionFixtureState(admin);
    let service: ResolveHttpFixture | undefined;
    try {
      const s = await seedResolve(accounts, 'max');
      const { actor, accountId, group } = s;
      const { subjectId, conversationId } = await saveResolveDialog(accounts, s, '389001');
      const sessionId = await sessions.responsibility(
        { ...actor, csrf: '', groupIds: [group], accountIds: [accountId] },
        { id: subjectId, tenantId: actor.tenantId, groupId: group, accountId, conversationId },
      );
      vi.stubEnv('DATABASE_URL', runtimeUrl);
      vi.stubEnv('LOCAL_AUTH_PUBLIC_ORIGIN', publicOrigin);
      const http = await bootResolveHttp();
      service = http;
      const provider = http.app.get(CallProvider);
      const reserve = vi.spyOn(provider, 'reserve').mockImplementation((_scope, record) =>
        Promise.resolve({
          ...record,
          state: 'ringing',
          providerCallId: randomUUID(),
          native: { accountId, externalId: '389001', generation: 'fixture', selectionVersion: 0 },
        }),
      );
      const context = {
        account_id: accountId,
        subject_id: subjectId,
        conversation_id: conversationId,
        session_id: sessionId,
        client_instance_id: randomUUID(),
        expected_assignment_version: 0,
        dialog_generation: 0,
      };
      const prepare = {
        ...context,
        action: 'prepare',
        expected_revision: 0,
        direction: 'incoming',
        idempotency_key: randomUUID(),
      };
      const dialog = entry === 'dialog';
      const current = await issue(accounts, http, s, { subjectId, dialog });
      const another = await issue(accounts, http, s, { subjectId, dialog });
      const otherKind = await issue(accounts, http, s, { subjectId, dialog: !dialog });
      const local = await resolveHttpHeaders(accounts, s);
      const list = async (headers: Headers) => {
        const result = await http.post(route + '/query', headers, { contexts: [context] });
        expect(result.status).toBe(200);
        return MessageBoxCallListResponse.parse(result.body).accounts[0]?.calls;
      };
      const mixed = new Headers(current.headers);
      mixed.set('cookie', local.get('cookie') ?? '');
      expect((await http.post(route, mixed, prepare)).status).toBe(403);
      const stale = new Headers(current.headers);
      stale.set(revision, '2');
      expect((await http.post(route, stale, prepare)).status).toBe(403);
      expect(await list(current.headers)).toEqual([]);
      expect(reserve).not.toHaveBeenCalled();

      const acquired = await http.post(route, current.headers, prepare);
      expect(acquired.status).toBe(200);
      const call = MessageBoxCallResponse.parse(acquired.body);
      expect(await list(current.headers)).toEqual([call]);
      expect(await list(another.headers)).toEqual([]);
      expect(await list(otherKind.headers)).toEqual([]);
      expect(await list(local)).toEqual([]);
      expect((await http.post(route, another.headers, prepare)).status).toBe(409);
      expect((await http.post(route, otherKind.headers, prepare)).status).toBe(409);
      expect((await http.post(route, current.headers, prepare)).body).toEqual(call);

      await admin.query(
        "UPDATE calls.live_calls SET record=jsonb_set(record,'{leaseUntil}','0') WHERE tenant_id=$1 AND id=$2",
        [actor.tenantId, call.id],
      );
      const claim = {
        ...prepare,
        action: 'claim',
        call_id: call.id,
        expected_revision: call.revision,
        idempotency_key: randomUUID(),
      };
      expect((await http.post(route, another.headers, claim)).status).toBe(409);
      expect(
        (await http.post(route, otherKind.headers, { ...claim, action: 'resume' })).status,
      ).toBe(409);
      expect((await http.post(route, local, claim)).status).toBe(409);
      expect((await http.post(route, current.headers, claim)).status).toBe(200);

      await admin.query(
        'UPDATE identity.memberships SET enabled=false,membership_revision=membership_revision+1 WHERE id=$1',
        [actor.membershipId],
      );
      expect((await http.post(route, current.headers, prepare)).status).toBe(403);
      await admin.query(
        'UPDATE identity.memberships SET enabled=true,membership_revision=membership_revision+1 WHERE id=$1',
        [actor.membershipId],
      );
      expect(
        (await http.post(route + '/query', current.headers, { contexts: [context] })).status,
      ).toBe(403);
      expect(reserve).toHaveBeenCalledTimes(1);
    } finally {
      await service?.app.close();
      vi.unstubAllEnvs();
      const tenants = accounts.access.trackedTenantIds;
      for (const table of [
        'calls.control_commands',
        'calls.live_calls',
        'integrations.dialog_launches',
        'integrations.cabinet_launches',
        'integrations.mappings',
        'integrations.configurations',
      ])
        await admin.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [tenants]);
      await sessions.cleanup(tenants);
      await accounts.close();
    }
  },
  30_000,
);

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxChannelConsentResponse,
  MessageBoxOutgoingCommandResponse,
  MessageBoxProviderCapabilitiesResponse,
  MessageBoxScopedOutboundPolicyResponse,
  type MessageBoxScopedOutboundPolicyQuery,
} from '@app/contracts';
import { deriveLocalSessionCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import { HistorySeed } from '../fixtures/history-seed.js';
import { OutgoingNativeClient } from '../fixtures/outgoing-native-client.js';
import { OutgoingNativeCleanup } from '../fixtures/outgoing-native-cleanup.js';
import { OutgoingNativeState } from '../fixtures/outgoing-native-state.js';
import { UserPolicyState } from '../fixtures/user-group-policy-state.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';

vi.setConfig({ hookTimeout: 20_000, testTimeout: 15_000 });
const childApp = new URL('../../.cache/mb4-040-outbound-policy-app.mjs', import.meta.url);
const http = new OutgoingNativeClient(childApp);
let access: AccessFixture | undefined;
let policy: UserPolicyState;
let state: OutgoingNativeState;
let own: Awaited<ReturnType<typeof selection>>;
let foreign: Awaited<ReturnType<typeof selection>>;

function query(input: MessageBoxScopedOutboundPolicyQuery): URLSearchParams {
  return new URLSearchParams(Object.entries(input).map(([name, value]) => [name, String(value)]));
}

function read(input: MessageBoxScopedOutboundPolicyQuery, actor?: PolicyScenario) {
  const path = 'messages/outbound-policy?' + query(input).toString();
  const headers = actor ? { cookie: actor.cookie } : {};
  return fetch(http.base + '/api/v1/' + path, { headers, signal: AbortSignal.timeout(4000) });
}

async function denied(response: Response, status: number, code: string): Promise<void> {
  const body = MessageBoxApiError.parse(await response.json());
  expect({ status: response.status, code: body.error.code }).toEqual({ status, code });
  expect(response.headers.get('cache-control')).toBe('no-store');
}

async function json(response: Response, status: number): Promise<unknown> {
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(status);
  return body;
}

async function selection(
  role: 'manager' | 'tenant_admin' = 'manager',
  responsibility: 'own' | 'none' | 'foreign' = 'own',
) {
  if (!access) throw new Error('Missing access fixture');
  const owners = { actorOwner: role === 'tenant_admin', targetOwner: role === 'manager' };
  const s = await access.seed({ role, ...owners });
  const actor = {
    ...(await policy.seed(s, { actorRole: role, accounts: 3, ...owners })),
    cookie: 'mb_session=' + s.cookie,
    csrf: deriveLocalSessionCsrf(s.cookie),
  };
  await policy.csrf(actor, true);
  const history = new HistorySeed(state.admin);
  await history.configureAccounts(actor);
  await state.connect(actor.tenantId);
  const accountId = history.account(actor, 1);
  await state.admin.query(
    "UPDATE connections.accounts SET native_binding=jsonb_set(native_binding,'{profile}',to_jsonb($3::text)) WHERE tenant_id=$1 AND id=$2",
    [actor.tenantId, accountId, 'v3:c5148946340d06c9549ea3a539daab723c88fad5:whatsapp'],
  );
  const subject = await history.subject(actor, { accountIds: [accountId] });
  const sessionId =
    responsibility === 'none'
      ? randomUUID()
      : await history.session(actor, subject, {
          ownerId: responsibility === 'own' ? actor.actorId : actor.targetId,
          endedAt: null,
          endedBy: null,
          closeReason: null,
        });
  return {
    actor,
    target: {
      subject_id: subject.id,
      account_id: accountId,
      conversation_id: history.route(subject).id,
      session_id: sessionId,
      expected_version: 0,
      expected_assignment_version: 0,
      dialog_generation: subject.generation,
    },
  };
}

beforeAll(async () => {
  access = await openAccessFixture();
  policy = new UserPolicyState(access);
  state = new OutgoingNativeState(access.database.admin);
  await http.start(access.database.runtimeUrl, false);
  own = await selection();
  foreign = await selection();
});

afterAll(async () => {
  try {
    await http.close();
    if (access) {
      await new OutgoingNativeCleanup(access.database.admin).remove({
        tenants: access.trackedTenantIds,
        bootstraps: [],
        loginBuckets: [],
      });
    }
  } finally {
    await access?.close();
  }
});

function observedAccounts() {
  return http.events
    .filter((event) => event.stage === 'policy-observed')
    .map((event) => event.accountId);
}

function arm({ actor, target }: typeof own, action: 'pause' | 'fault') {
  return http.control({
    type: 'arm',
    tenantId: actor.tenantId,
    subjectId: target.subject_id,
    accountId: target.account_id,
    action,
    operation: 'policy',
    stage: 'policy',
  });
}

async function duringObservation<T>(s: typeof own, work: () => Promise<T>) {
  await arm(s, 'pause');
  const paused = http.wait('paused', http.events.length);
  const pending = read(s.target, s.actor);
  const result = await Promise.race([paused, pending])
    .then((event) => {
      expect(event).toMatchObject({ type: 'paused', accountId: s.target.account_id });
      return work();
    })
    .finally(() => http.control({ type: 'release' }));
  return { response: await pending, result };
}

function ledger({ actor: { tenantId, actorId }, target }: typeof own) {
  return state.counts({ tenantId, actorId, subjectId: target.subject_id });
}
function send({ actor, target }: typeof own, key = randomUUID()) {
  return http.post(actor, 'messages', { ...target, idempotency_key: key, text: 'Synthetic reply' });
}

async function confirm({ actor, target }: typeof own) {
  const response = await http.post(actor, 'subjects/' + target.subject_id + '/channel-consents', {
    account_id: target.account_id,
    conversation_id: target.conversation_id,
    session_id: target.session_id,
    expected_assignment_version: target.expected_assignment_version,
    dialog_generation: target.dialog_generation,
    idempotency_key: randomUUID(),
  });
  const consent = MessageBoxChannelConsentResponse.parse(await json(response, 200));
  const { consent_id: consentId, consent_version: consentVersion } = consent;
  return { actor, target: { ...target, consent_id: consentId, consent_version: consentVersion } };
}

it('reads confirmed limits for the employee’s own reply without writing a Send intent', async () => {
  const before = await ledger(own);
  const observed = observedAccounts();
  const response = await read(own.target, own.actor);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const ready = { support: true, readiness: 'ready' };
  expect(MessageBoxScopedOutboundPolicyResponse.parse(await json(response, 200))).toEqual({
    schemaVersion: 1,
    direction: 'outgoing',
    chatKind: 'direct',
    text: { ...ready, maxCodePoints: 123 },
    document: { ...ready, maxBytes: 12345, allowedMimeTypes: ['application/pdf'] },
    voice: { ...ready, maxBytes: 16777216, allowedMimeTypes: ['audio/ogg'] },
  });
  expect(observedAccounts()).toEqual([...observed, own.target.account_id]);
  expect(await ledger(own)).toEqual(before);
});

it('keeps policy unknown when the provider observation is invalid', async () => {
  await arm(own, 'fault');
  const result = MessageBoxScopedOutboundPolicyResponse.parse(
    await json(await read(own.target, own.actor), 200),
  );
  expect(result.text).toEqual({ support: null, readiness: 'unknown', maxCodePoints: null });
  const unknown = { support: null, readiness: 'unknown', maxBytes: null, allowedMimeTypes: null };
  expect([result.document, result.voice]).toEqual([unknown, unknown]);
});

it.each(['none', 'foreign'] as const)('closes %s responsibility', async (ownership) => {
  const s = await selection('manager', ownership);
  const before = observedAccounts();
  await denied(await read(s.target, s.actor), 404, 'RESOURCE_UNAVAILABLE');
  expect(observedAccounts()).toEqual(before);
});

it('does not observe a foreign tenant or mismatched conversation', async () => {
  const mismatched = { ...own.target, conversation_id: foreign.target.conversation_id };
  const before = observedAccounts();
  await denied(await read(foreign.target, own.actor), 404, 'RESOURCE_UNAVAILABLE');
  await denied(await read(mismatched, own.actor), 404, 'RESOURCE_UNAVAILABLE');
  expect(observedAccounts()).toEqual(before);
});

it.each(['expected_version', 'expected_assignment_version', 'dialog_generation'] as const)(
  'closes stale %s before provider observation',
  async (field) => {
    const before = observedAccounts();
    const stale = { ...own.target, [field]: own.target[field] + 1 };
    await denied(await read(stale, own.actor), 404, 'RESOURCE_UNAVAILABLE');
    expect(observedAccounts()).toEqual(before);
  },
);

it.each(['&actor_id=anything', '&expected_version=1', '&consent_version=1', '&account_id[]=other'])(
  'rejects malformed or extra query components %s',
  async (suffix) => {
    const path = 'messages/outbound-policy?' + query(own.target).toString() + suffix;
    await denied(await http.get(own.actor, path), 400, 'VALIDATION_FAILED');
  },
);

it.each(['', '01', '1e0', '9007199254740992'])(
  'rejects non-canonical version %j',
  async (value) => {
    const params = query(own.target);
    params.set('expected_version', value);
    const response = await http.get(own.actor, 'messages/outbound-policy?' + params.toString());
    await denied(response, 400, 'VALIDATION_FAILED');
  },
);

it('rejects a missing cookie and an archived subject', async () => {
  const s = await selection();
  await denied(await read(s.target), 401, 'SESSION_UNAVAILABLE');
  await state.archive(s.actor.tenantId, s.target.subject_id, true);
  await denied(await read(s.target, s.actor), 404, 'RESOURCE_UNAVAILABLE');
});

it('closes the result when the own cookie expires between phases', async () => {
  const s = await selection();
  await state.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '2 seconds' WHERE id=$1",
    [s.actor.sessionId],
  );
  const { response } = await duringObservation(s, async () => {
    await state.admin.query(
      "SELECT pg_sleep_until(expires_at+interval '10 milliseconds') FROM identity.local_auth_sessions WHERE id=$1",
      [s.actor.sessionId],
    );
  });
  await denied(response, 401, 'SESSION_UNAVAILABLE');
});

it('closes the result after actual logout commits during observation', async () => {
  const s = await selection();
  const { response } = await duringObservation(s, async () => {
    expect(await json(await http.post(s.actor, 'auth/logout', {}), 200)).toMatchObject({
      revocation: 'confirmed',
    });
  });
  await denied(response, 401, 'SESSION_UNAVAILABLE');
});

it('requires current channel consent and rejects a consent superseded during observation', async () => {
  const s = await selection();
  await state.admin.query(
    'UPDATE messaging.subjects SET requires_send_acknowledgement=true WHERE tenant_id=$1 AND id=$2',
    [s.actor.tenantId, s.target.subject_id],
  );
  const before = await ledger(s);
  await denied(await read(s.target, s.actor), 409, 'CHANNEL_CHOICE_REQUIRED');
  const first = await confirm(s);
  expect(first.target.consent_version).toBe(1);
  // Release immediately after the new consent commits so the old read can revalidate within its deadline.
  const { response, result: second } = await duringObservation(first, () => confirm(s));
  expect(second.target.consent_version).toBe(first.target.consent_version + 1);
  await denied(response, 409, 'CHANNEL_CHOICE_REQUIRED');
  await json(await read(second.target, second.actor), 200);
  expect(await ledger(s)).toEqual({ ...before, dialog_commands: '2' });
});

it('rechecks selected-empty Access policy after observation and again in Send', async () => {
  const s = await selection();
  const before = await ledger(s);
  const { response } = await duringObservation(s, async () => {
    await state.admin.query(
      "UPDATE access.user_send_policies SET mode='selected', config_version=config_version+1 WHERE tenant_id=$1 AND user_id=$2",
      [s.actor.tenantId, s.actor.actorId],
    );
  });
  await denied(response, 404, 'RESOURCE_UNAVAILABLE');
  await denied(await send(s), 404, 'RESOURCE_UNAVAILABLE');
  expect(await ledger(s)).toEqual(before);
});

it('leaves authorized Send and its idempotent replay working over HTTP', async () => {
  const key = randomUUID();
  const first = MessageBoxOutgoingCommandResponse.parse(await json(await send(own, key), 202));
  const after = await ledger(own);
  expect(after).toMatchObject({ messages: '1', outgoing_outbox: '1', send_attempts: '1' });
  expect(await json(await send(own, key), 202)).toEqual(first);
  expect(await ledger(own)).toEqual(after);
});

it('retains the capabilities DTO and tenant-admin gate on the diagnostics route', async () => {
  const admin = await selection('tenant_admin');
  const path = (accountId: string) => 'provider-accounts/' + accountId + '/capabilities';
  await denied(await http.get(own.actor, path(own.target.account_id)), 403, 'ACCESS_DENIED');
  const response = await http.get(admin.actor, path(admin.target.account_id));
  expect(MessageBoxProviderCapabilitiesResponse.parse(await json(response, 200))).toMatchObject({
    schemaVersion: 1,
    accountId: admin.target.account_id,
    provider: 'whatsapp',
    observation: 'observed',
    diagnostic: { code: 'CAPABILITIES_OBSERVED' },
  });
});

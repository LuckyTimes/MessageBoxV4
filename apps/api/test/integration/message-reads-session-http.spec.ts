import {
  MessageBoxApiError,
  MessageBoxLocalLogoutResponse,
  MessageBoxMarkReadResponse,
  type MessageBoxErrorCode,
} from '@app/contracts';
import { expect, it } from 'vitest';
import { BindingState } from '../fixtures/binding-state.js';
import { historyCutoff, HistorySeed } from '../fixtures/history-seed.js';
import { openLocalAuthSecurityHttp } from '../fixtures/local-auth-acceptance-http.js';
import { UserPolicyState } from '../fixtures/user-group-policy-state.js';

async function expectDenied(response: Response, status: number, code: MessageBoxErrorCode) {
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.getSetCookie()).toEqual([]);
  const { error } = MessageBoxApiError.parse(await response.json());
  expect(error.code).toBe(code);
  expect(error).not.toHaveProperty('details');
}

it('preserves the first receipt and refuses a second read from a logged-out session', async () => {
  const auth = await openLocalAuthSecurityHttp();
  const { access } = auth.http;
  const { admin } = access.database;
  const policy = new UserPolicyState(access);
  const binding = new BindingState(admin);
  try {
    const initial = await access.seed({ role: 'manager', actorOwner: false, targetOwner: false });
    const owner = {
      ...(await policy.seed(initial, { actorRole: 'manager', accounts: 1 })),
      csrf: '',
    };
    const seed = new HistorySeed(admin);
    await seed.configureAccounts(owner);
    const subject = await seed.subject(owner);
    const session = await seed.session(owner, subject, {
      startedAt: historyCutoff,
      endedAt: null,
    });
    const read = await seed.message(owner, subject, { sessionId: session, source: 'live' });
    const unread = await seed.message(owner, subject, { sessionId: session, source: 'live' });
    const login = await auth.login(owner);
    const endpoint = '/api/v1/subjects/' + subject.id;
    const headers = auth.http.headers(login);
    const post = (path: string, body: unknown, requestHeaders = headers) =>
      fetch(auth.http.origin + path, {
        method: 'POST',
        headers: requestHeaders,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
    const request = (message: string) => ({
      session_id: session,
      dialog_generation: subject.generation,
      expected_assignment_version: 0,
      message_ids: [message],
    });

    const first = await post(endpoint + '/read', request(read));
    expect(first.status).toBe(200);
    expect(MessageBoxMarkReadResponse.parse(await first.json())).toMatchObject({
      accepted_message_ids: [read],
      unread_count: 1,
    });

    const logout = await post('/api/v1/auth/logout', {});
    expect(logout.status).toBe(200);
    expect(MessageBoxLocalLogoutResponse.parse(await logout.json()).revocation).toBe('confirmed');
    const before = await binding.snapshot(owner.tenantId);
    const deliveryEffects = async () => {
      const result = await admin.query<{ outbox: number; attempts: number }>(
        `SELECT (SELECT count(*)::int FROM messaging.outgoing_outbox WHERE tenant_id=$1) AS outbox,
                (SELECT count(*)::int FROM messaging.send_attempts WHERE tenant_id=$1) AS attempts`,
        [owner.tenantId],
      );
      return result.rows;
    };

    await expectDenied(await post(endpoint + '/read', request(unread)), 403, 'csrf_invalid');
    expect(await binding.snapshot(owner.tenantId)).toEqual(before);
    expect(await binding.rows(owner.tenantId, 'messaging.message_reads')).toEqual([
      expect.objectContaining({ message_id: read, session_id: session, reader_id: owner.actorId }),
    ]);
    expect(await deliveryEffects()).toEqual([{ outbox: 0, attempts: 0 }]);

    await expectDenied(
      await post(endpoint + '/read', request(unread), { ...headers, 'x-csrf-token': 'invalid' }),
      403,
      'ACCESS_DENIED',
    );
    const cookieless = new Headers(headers);
    cookieless.delete('cookie');
    await expectDenied(
      await post(endpoint + '/read', request(unread), Object.fromEntries(cookieless.entries())),
      401,
      'SESSION_UNAVAILABLE',
    );

    const close = await post(endpoint + '/session-commands', {
      action: 'close',
      idempotency_key: unread,
      expected_version: 1,
      dialog_generation: subject.generation,
      expected_assignment_version: 0,
      session_id: session,
    });
    expect(close.status).toBe(401);
    expect(MessageBoxApiError.parse(await close.json()).error.code).toBe('SESSION_UNAVAILABLE');

    const deleted = await admin.query('DELETE FROM identity.local_auth_sessions WHERE id=$1', [
      login.view.principal.sessionId,
    ]);
    expect(deleted.rowCount).toBe(1);
    await expectDenied(await post(endpoint + '/read', request(unread)), 403, 'csrf_invalid');
    expect(await binding.snapshot(owner.tenantId)).toEqual(before);
    expect(await deliveryEffects()).toEqual([{ outbox: 0, attempts: 0 }]);
  } finally {
    try {
      await binding.cleanup(policy.tenants);
      await policy.cleanup();
    } finally {
      await auth.close();
    }
  }
}, 30000);

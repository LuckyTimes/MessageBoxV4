import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  MessageBoxApiError,
  MessageBoxConnectorLogPageResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxMarkReadResponse,
  MessageBoxProvisionWorkspaceResponse,
  MessageBoxSessionCommandResponse,
} from '@app/contracts';
import { openProvisioningHttpFixture, type ProvisioningHttpFixture } from '../fixtures/platform-provisioning.js';
import { sessionCommand } from '../fixtures/session-race-support.js';
import { openCorpus, type TenantIsolationCorpus } from '../fixtures/tenant-isolation-corpus.js';
import {
  changeMembership, createStaff, error, expectErrorCode, history, historyItems, http, login,
  mark, memberInput, read, roster, session, subjectPath, update, type RequestHeaders,
} from '../fixtures/tenant-isolation-fixture.js';
import { uniqueCookie } from '../fixtures/user-policy-http-response.js';

const journal = z.object({
  entries: z.array(z.object({ tag: z.string().regex(/^[a-z0-9_-]+$/i), when: z.int() })).length(108),
});

async function requireCandidate(fixture: ProvisioningHttpFixture) {
  const root = new URL('../../drizzle/', import.meta.url);
  const bytes = await readFile(new URL('meta/_journal.json', root), 'utf8');
  const { entries } = journal.parse(JSON.parse(bytes));
  expect(entries.at(-1)?.tag).toBe('0107_mb4_security_052_003');
  const expected = await Promise.all(
    entries.map(async ({ tag, when }, index) => {
      const sql = await readFile(new URL(tag + '.sql', root));
      const hash = createHash('sha256').update(sql).digest('hex');
      return { id: index + 1, hash, created_at: String(when) };
    }),
  );
  const applied = await fixture.database.admin.query(
    'SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id',
  );
  expect(applied.rows).toEqual(expected);
}

type LoginStage = 'ready' | 'provision' | 'bootstrap' | 'login' | 'restore' | 'logout';
type Attempt = { sample: number; stage: LoginStage; statuses: Partial<Record<LoginStage, number>>; code: string };

async function observe(
  attempt: Attempt,
  stage: LoginStage,
  request: Promise<Response>,
  expected = 200,
) {
  Object.assign(attempt, { stage, code: 'NO_RESPONSE' });
  const reply = await request;
  Object.assign(attempt.statuses, { [stage]: reply.status });
  Object.assign(attempt, { code: 'INVALID_RESPONSE' });
  if (reply.status !== expected) {
    const failure = MessageBoxApiError.safeParse(await reply.json().catch(() => null));
    if (failure.success) {
      const { code, correlationId } = failure.data.error;
      Object.assign(attempt, { code, correlationId });
    }
    throw new Error('Unexpected HTTP status at ' + stage);
  }
  return reply;
}

async function sessions(fixture: ProvisioningHttpFixture, workspace: MessageBoxProvisionWorkspaceResponse) {
  const { rows } = await fixture.database.admin.query<{ issued: number; active: number; jit: string }>(
    "SELECT current_setting('jit') AS jit, count(*)::int AS issued, " +
      'count(*) FILTER (WHERE revoked_at IS NULL AND expires_at > now())::int AS active ' +
      'FROM identity.local_auth_sessions WHERE tenant_id = $1 AND user_id = $2',
    [workspace.tenantId, workspace.ownerId],
  );
  const summary = rows[0];
  if (!summary) throw new Error('Missing fixture observation');
  return summary;
}

async function attemptLogin(
  attempt: Attempt,
  tenantId: string,
  ownerId: string,
  body: ReturnType<typeof memberInput>,
) {
  const bootstrap = await observe(attempt, 'bootstrap', http('GET', 'auth/bootstrap'));
  const { csrfToken } = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
  const cookie = uniqueCookie(bootstrap, 'mb_auth_bootstrap');
  const headers = { cookie, 'x-csrf-token': csrfToken };
  const input = { tenantId, email: body.email, password: body.password };
  const response = await observe(attempt, 'login', http('POST', 'auth/login', headers, input));
  const result = MessageBoxLocalSessionResponse.parse(await response.json());
  if (result.state !== 'authenticated') throw new Error('No synthetic login');
  expect(response.headers.get('cache-control')).toBe('no-store');
  const principal = result.principal;
  expect(principal.tenantId === tenantId && principal.userId === ownerId && principal.hasOwnerGrant).toBe(true);
  const auth = { cookie: uniqueCookie(response, 'mb_session'), 'x-csrf-token': result.csrfToken };
  const restored = await observe(attempt, 'restore', http('GET', 'auth/session', auth));
  const current = MessageBoxLocalSessionResponse.parse(await restored.json());
  expect(current.state === 'authenticated' && current.principal.sessionId === principal.sessionId).toBe(true);
  return auth;
}

let fixture: ProvisioningHttpFixture;
beforeAll(async () => {
  const opened = await openProvisioningHttpFixture();
  try {
    await requireCandidate(opened);
    fixture = opened;
    return () => opened.close();
  } catch (failure) {
    await opened.close();
    throw failure;
  }
}, 30_000);

it.each([1, 2, 3])('SEC-03 F04 sample %i issues and retires one synthetic session', async (sample) => {
  const attempt: Attempt = { sample, stage: 'ready', statuses: {}, code: 'NO_RESPONSE' };
  const facts: Record<string, unknown> = { attempt };
  let workspace: MessageBoxProvisionWorkspaceResponse | undefined;
  try {
    const ready = fetch('http://127.0.0.1:18731/api/health/ready', {
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    await observe(attempt, 'ready', ready);
    const body = memberInput('tenant_admin');
    const pending = fixture.post(await fixture.seed(), {
      intentKey: randomUUID(),
      workspaceName: 'Synthetic review ' + String(sample),
      ownerEmail: body.email,
      ownerName: body.name,
      password: body.password,
    });
    const created = await observe(attempt, 'provision', pending, 201);
    workspace = MessageBoxProvisionWorkspaceResponse.parse(await created.json());
    facts['before'] = await sessions(fixture, workspace);
    expect(facts['before']).toMatchObject({ issued: 0, active: 0 });
    const auth = await attemptLogin(attempt, workspace.tenantId, workspace.ownerId, body);
    facts['afterLogin'] = await sessions(fixture, workspace);
    expect(facts['afterLogin']).toMatchObject({ issued: 1, active: 1 });
    await observe(attempt, 'logout', http('POST', 'auth/logout', auth, {}));
    await expectErrorCode(http('GET', 'auth/session', auth), 401, 'SESSION_UNAVAILABLE');
    expect(await sessions(fixture, workspace)).toMatchObject({ issued: 1, active: 0 });
    attempt.code = 'OK';
  } finally {
    if (workspace) facts['final'] = await sessions(fixture, workspace).catch(() => 'DB_UNAVAILABLE');
    process.stdout.write('MB4096_F04 ' + JSON.stringify(facts) + '\n');
  }
}, 30_000);

describe('Synthetic tenant projections', () => {
  let corpus: TenantIsolationCorpus;
  beforeAll(async () => {
    corpus = await openCorpus();
    return () => corpus.close();
  }, 40_000);
  it('SEC-06 commits the same command key independently across simultaneous tenants', async () => {
    const body = sessionCommand();
    const pending = await Promise.all(Object.values(corpus.tenants).map(async (tenant) => {
      const { id } = await corpus.freshSubject(tenant, 'conversation');
      const { headers, userId } = tenant.manager;
      const submit = () => read(
        http('POST', subjectPath(id, 'session-commands'), headers, body),
        200,
        MessageBoxSessionCommandResponse,
      );
      return { id, userId, submit };
    }));
    const accepted = await Promise.all(pending.map(({ submit }) => submit()));
    const bindings = pending.map(({ id, userId }) => ({
      outcome: { subject_id: id, version: 1 },
      current: { responsibility: { owner_user_id: userId } },
    }));
    expect(accepted).toMatchObject(bindings);
    await corpus.unchanged(async () => {
      expect(await Promise.all(pending.map(({ submit }) => submit()))).toEqual(accepted);
    });
  }, 20_000);

  describe.each([['A', 'B'], ['B', 'A']] as const)('%s alongside %s', (local, neighbor) => {
    const own = () => corpus.tenants[local];
    const other = () => corpus.tenants[neighbor];

    it('SEC-01 keeps shared email and provider identifiers in separate histories', async () => {
      const a = own();
      const b = other();
      const admin = await historyItems(a.owner.headers, a.subject.id);
      expect(admin.some((item) => item.id === a.hidden)).toBe(true);
      const items = await historyItems(a.manager.headers, a.subject.id);
      expect(items.map((item) => item.id).sort()).toEqual([a.visible, a.session + ':start'].sort());
      expect(items.find((item) => item.id === a.visible)).toMatchObject({
        external_message_id: '12345',
        account: { id: a.account.id },
      });
      expect(JSON.stringify([...items, ...admin]).includes(b.visible)).toBe(false);
      expect(await corpus.activeOwnerIds(a.tenantId)).toEqual([a.owner.userId]);
      await corpus.unchanged(async () => {
        const denied = await error(http('GET', 'subjects', corpus.platform), 401);
        expect(denied).toEqual(await error(http('GET', 'subjects'), 401));
      });
    });

    it('SEC-02 protects both a subject outside the group and another tenant', async () => {
      const a = own();
      const get = (id: string) => http('GET', subjectPath(id, 'history'), a.manager.headers);
      expect((await history(a.manager.headers, a.subject.id)).subject_id).toBe(a.subject.id);
      expect((await history(a.owner.headers, a.outside.id)).subject_id).toBe(a.outside.id);
      await corpus.expectForeignAndUnknownError(get, other().subject.id, 404);
      await corpus.expectForeignAndUnknownError(get, a.outside.id, 404);
    });

    it('SEC-02 restricts read effects to a visible message of the active session', async () => {
      const a = own();
      const acknowledge = (id: string) => mark(a.manager.headers, a, id);
      const result = await read(acknowledge(a.visible), 200, MessageBoxMarkReadResponse);
      expect(result.accepted_message_ids).toEqual([a.visible]);
      await corpus.expectForeignAndUnknownError(acknowledge, other().visible, 404);
    });

    it('SEC-02 accepts a continuation only in the issuing context', async () => {
      const a = own();
      const b = other();
      const page = await history(a.manager.headers, a.subject.id);
      if (!page.newer_cursor) throw new Error('Missing positive cursor');
      const query = '?' + new URLSearchParams({ cursor: page.newer_cursor, direction: 'newer' }).toString();
      await history(a.manager.headers, a.subject.id, query);
      await history(b.manager.headers, b.subject.id);
      await corpus.unchanged(() => expectErrorCode(
        http('GET', subjectPath(b.subject.id, 'history') + query, b.manager.headers),
        409,
        'CURSOR_EXPIRED',
      ));
    });

    it('SEC-03 requires unambiguous authority and CSRF on an otherwise valid write', async () => {
      const { owner, current } = own();
      const { member } = await createStaff(owner, 'manager', [current.id]);
      const change = (headers: RequestHeaders) =>
        update(headers, member.id, { name: 'Updated', expectedConfigVersion: member.configVersion });
      const mixed = { ...owner.headers, authorization: 'Bearer invalid-synthetic-session' };
      await corpus.unchanged(async () => {
        await expectErrorCode(http('GET', 'memberships', mixed), 403, 'ACCESS_DENIED');
        await expectErrorCode(change(mixed), 403, 'ACCESS_DENIED');
        await expectErrorCode(change({ ...owner.headers, 'x-csrf-token': 'invalid' }), 403, 'ACCESS_DENIED');
      });
      expect((await change(owner.headers)).status).toBe(200);
      expect((await roster(owner.headers)).find((item) => item.id === member.id)?.name).toBe('Updated');
    });

    it('SEC-06 refuses a committed replay after disable and re-enable', async () => {
      const a = own();
      const { input, member } = await createStaff(a.owner, 'manager', [a.current.id]);
      const actor = await login(input);
      const { id } = await corpus.freshSubject(a, 'conversation');
      const command = sessionCommand();
      const start = () => http('POST', subjectPath(id, 'session-commands'), actor.headers, command);
      const accepted = await read(start(), 200, MessageBoxSessionCommandResponse);
      expect(accepted.outcome.subject_id).toBe(id);
      const replay = () => corpus.unchanged(() => expectErrorCode(start(), 401, 'SESSION_UNAVAILABLE'));
      const set = (enabled: boolean, expectedConfigVersion: string) =>
        changeMembership(a.owner.headers, member.id, { enabled, expectedConfigVersion });
      const disabled = await set(false, member.configVersion);
      await replay();
      await set(true, disabled.configVersion);
      await replay();
      expect((await session((await login(input)).headers, id)).subject_id).toBe(id);
    }, 20_000);

    it('SEC-08 restricts the typed log page to an administrator of the account', async () => {
      const a = own();
      const { rows } = await fixture.database.admin.query<{ id: string }>(
        'INSERT INTO audit.account_logs (id, tenant_id, account_id, operation, direction, outcome, level) ' +
          "SELECT gen_random_uuid(), $1, $2, 'account_state', 'system', 'info', 'warning' " +
          'FROM generate_series(1, 51) RETURNING id',
        [a.tenantId, a.account.id],
      );
      const logs = (id: string, headers = a.owner.headers, query = '') =>
        http('GET', 'provider-accounts/' + id + '/logs?level=warning' + query, headers);
      const page = await read(logs(a.account.id), 200, MessageBoxConnectorLogPageResponse);
      expect(page.items).toHaveLength(50);
      if (!page.nextCursor) throw new Error('Missing audit continuation');
      const query = '&cursor=' + encodeURIComponent(page.nextCursor);
      const next = await read(logs(a.account.id, a.owner.headers, query), 200, MessageBoxConnectorLogPageResponse);
      expect(next.nextCursor === null).toBe(true);
      expect([...page.items, ...next.items].map(({ id }) => id).sort()).toEqual(rows.map(({ id }) => id).sort());
      await corpus.unchanged(() => expectErrorCode(
        logs(a.account.id, a.tenantAdmin.headers, query), 409, 'CURSOR_EXPIRED',
      ));
      await corpus.unchanged(() => expectErrorCode(logs(a.account.id, a.manager.headers), 403, 'ACCESS_DENIED'));
      await corpus.expectForeignAndUnknownError((id) => logs(id), other().account.id, 404);
    });
  });
});

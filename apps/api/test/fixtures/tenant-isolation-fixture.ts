import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxSessionStateResponse as SessionState,
  type MessageBoxContactBindingRequest,
  type MessageBoxCreateMembershipRequest,
  MessageBoxHistoryResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalSessionResponse as LocalSession,
  MessageBoxMembershipDirectoryResponse,
  MessageBoxMembershipResponse,
  MessageBoxProvisionWorkspaceResponse,
  MessageBoxUpdateMembershipRequest,
  type MessageBoxMembershipDirectoryEntry,
} from '@app/contracts';
import type { HistoryRoute, HistorySubject } from './history-seed.js';
import type { PlatformScenario, ProvisioningHttpFixture } from './platform-provisioning.js';
import { uniqueCookie } from './user-policy-http-response.js';

const origin = 'https://tenant-isolation.example.invalid';
const apiBase = 'http://127.0.0.1:18731/api/v1/';
const ownerEmail = 'shared-owner@example.invalid';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT';
type StaffRole = MessageBoxCreateMembershipRequest['role'];
type LoginInput = Readonly<{ tenantId: string; email: string; password: string }>;
export type RequestHeaders = Readonly<Record<string, string>>;
export type Actor = Extract<LocalSession, { state: 'authenticated' }>['principal'] &
  Readonly<{ headers: RequestHeaders }>;

export function http(
  method: Method,
  path: string,
  headers: RequestHeaders = {},
  body?: unknown,
): Promise<Response> {
  return fetch(apiBase + path, {
    method,
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
}

export async function read<T>(
  request: Promise<Response>,
  status: number,
  schema: Readonly<{ parse(value: unknown): T }>,
): Promise<T> {
  const response = await request;
  const body: unknown = await response.json();
  const failure = MessageBoxApiError.safeParse(body);
  expect(response.status, failure.success ? failure.data.error.code : response.statusText).toBe(
    status,
  );
  return schema.parse(body);
}

export async function error(
  request: Promise<Response>,
  status: number,
): Promise<Readonly<{ code: string; message: string }>> {
  const response = await request;
  expect(response.status).toBe(status);
  expect(response.headers.getSetCookie()).toHaveLength(0);
  const {
    error: { code, message },
  } = MessageBoxApiError.parse(await response.json());
  return { code, message };
}

export async function login(input: LoginInput, predecessor?: RequestHeaders): Promise<Actor> {
  const bootstrap = await http('GET', 'auth/bootstrap');
  expect(bootstrap.status).toBe(200);
  const { csrfToken } = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
  const cookie = [uniqueCookie(bootstrap, 'mb_auth_bootstrap'), predecessor?.['cookie']]
    .filter(Boolean)
    .join('; ');
  const response = await http('POST', 'auth/login', { cookie, 'x-csrf-token': csrfToken }, input);
  expect(response.status).toBe(200);
  const session = LocalSession.parse(await response.json());
  if (session.state !== 'authenticated') throw new Error('Expected a real local session');
  expect(session.principal.tenantId).toBe(input.tenantId);
  return {
    ...session.principal,
    headers: { cookie: uniqueCookie(response, 'mb_session'), 'x-csrf-token': session.csrfToken },
  };
}

export function memberInput(
  role: StaffRole,
  groupIds: readonly string[] = [],
): Omit<MessageBoxCreateMembershipRequest, 'policy'> {
  return {
    email: randomUUID() + '@example.invalid',
    name: 'Synthetic ' + role,
    role,
    password: 'synthetic employee passphrase',
    groupIds: [...groupIds],
  };
}

export function update(
  actor: RequestHeaders,
  id: string,
  patch: MessageBoxUpdateMembershipRequest,
): Promise<Response> {
  return http('PATCH', 'memberships/' + id, actor, MessageBoxUpdateMembershipRequest.parse(patch));
}

export function roster(actor: RequestHeaders): Promise<MessageBoxMembershipDirectoryResponse> {
  return read(http('GET', 'memberships', actor), 200, MessageBoxMembershipDirectoryResponse);
}

export async function membership(
  actor: RequestHeaders,
  userId: string,
): Promise<MessageBoxMembershipDirectoryEntry> {
  const member = (await roster(actor)).items.find(({ id }) => id === userId);
  if (!member) throw new Error('Missing synthetic membership');
  return member;
}

export async function createStaff(
  owner: Actor,
  role: StaffRole,
  groupIds: readonly string[] = [],
): Promise<Readonly<{ member: MessageBoxMembershipResponse; input: LoginInput }>> {
  const staff = memberInput(role, groupIds);
  const member = await read(
    http('POST', 'memberships', owner.headers, staff),
    201,
    MessageBoxMembershipResponse,
  );
  return {
    member,
    input: { tenantId: owner.tenantId, email: staff.email, password: staff.password },
  };
}

export function history(
  actor: RequestHeaders,
  subjectId: string,
  query = '',
): Promise<MessageBoxHistoryResponse> {
  return read(
    http('GET', 'subjects/' + subjectId + '/history' + query, actor),
    200,
    MessageBoxHistoryResponse,
  );
}

export async function historyItems(
  actor: RequestHeaders,
  subjectId: string,
): Promise<MessageBoxHistoryResponse['items']> {
  const page = await history(actor, subjectId);
  if (page.older_cursor === null) {
    expect(page.has_more).toBe(false);
    return page.items;
  }
  expect(page.has_more).toBe(true);
  const query = new URLSearchParams({ cursor: page.older_cursor, direction: 'older' });
  const older = await history(actor, subjectId, '?' + query.toString());
  expect(older.items.length).toBeGreaterThan(0);
  expect(older.has_more).toBe(false);
  return [...older.items, ...page.items];
}

async function interruptProvisioning(
  fixture: ProvisioningHttpFixture,
  principal: PlatformScenario,
  body: Readonly<{ intentKey: string }>,
) {
  const { admin } = fixture.database;
  await admin.query('BEGIN');
  try {
    await admin.query('LOCK TABLE identity.password_credentials IN ACCESS EXCLUSIVE MODE');
    expect((await error(fixture.post(principal, body), 503)).code).toBe('DEPENDENCY_UNAVAILABLE');
  } finally {
    await admin.query('ROLLBACK');
  }
  const {
    rows: [reservation],
  } = await admin.query<{
    id: string;
    tenant_id: string;
    owner_id: string;
    state: string;
  }>(
    'SELECT id,tenant_id,owner_id,state FROM workspaces.provisioning_intents WHERE deployment_id=$1 AND platform_principal_id=$2 AND intent_key=$3',
    [fixture.deploymentId, principal.principalId, body.intentKey],
  );
  if (!reservation) throw new Error('Missing durable provisioning reservation');
  expect(reservation.state).toBe('reserved');
  const abandoned = await admin.query<{ workspaces: number; users: number; policies: number }>(
    'SELECT (SELECT count(*) FROM workspaces.workspaces WHERE id=$1)::int AS workspaces, (SELECT count(*) FROM identity.users WHERE tenant_id=$1)::int AS users, (SELECT count(*) FROM access.user_send_policies WHERE tenant_id=$1)::int AS policies',
    [reservation.tenant_id],
  );
  expect(abandoned.rows).toEqual([{ workspaces: 0, users: 0, policies: 0 }]);
  return {
    operationId: reservation.id,
    tenantId: reservation.tenant_id,
    ownerId: reservation.owner_id,
  };
}

export async function provisionTenant(
  fixture: ProvisioningHttpFixture,
  principal: PlatformScenario,
  label: 'A' | 'B' | 'race',
): Promise<Actor> {
  const password = 'synthetic workspace owner ' + label;
  const body = {
    intentKey: randomUUID(),
    workspaceName: 'Isolated ' + label,
    ownerEmail,
    ownerName: 'Owner ' + label,
    password,
  };
  const recovery =
    label === 'B' ? await interruptProvisioning(fixture, principal, body) : undefined;
  const create = () =>
    read(fixture.post(principal, body), 201, MessageBoxProvisionWorkspaceResponse);
  const [workspace, replay] = await Promise.all([create(), create()]);
  expect(replay).toEqual(workspace);
  if (recovery) expect(workspace).toMatchObject(recovery);
  const owner = await login({ tenantId: workspace.tenantId, email: ownerEmail, password });
  expect(owner).toMatchObject({
    userId: workspace.ownerId,
    role: 'tenant_admin',
    hasOwnerGrant: true,
  });
  return owner;
}

export function subjectPath(id: string, action: string): string {
  return 'subjects/' + id + '/' + action;
}
export function session(actor: RequestHeaders, id: string): Promise<SessionState> {
  return read(http('GET', subjectPath(id, 'session'), actor), 200, SessionState);
}

export function transfer(
  actor: RequestHeaders,
  subject: SessionState,
  groupId: string,
): Promise<Response> {
  return http('POST', subjectPath(subject.subject_id, 'transfers'), actor, {
    idempotency_key: randomUUID(),
    expected_version: subject.subject_version,
    expected_assignment_version: subject.assignment_version,
    dialog_generation: subject.dialog_generation,
    target_group_id: groupId,
  });
}

export function firstRoute(subject: HistorySubject): HistoryRoute {
  const route = subject.routes[0];
  if (!route) throw new Error('Missing synthetic conversation route');
  return route;
}

export async function bindingInput(
  actor: RequestHeaders,
  source: HistorySubject,
  target: HistorySubject,
  targetActor: RequestHeaders,
): Promise<MessageBoxContactBindingRequest> {
  const [sourceState, targetState] = await Promise.all([
    session(actor, source.id),
    session(targetActor, target.id),
  ]);
  return {
    source_subject_id: source.id,
    account_id: firstRoute(source).accountId,
    expected_source_version: sourceState.subject_version,
    expected_source_assignment_version: sourceState.assignment_version,
    expected_source_generation: sourceState.dialog_generation,
    idempotency_key: randomUUID(),
    target: {
      kind: 'existing',
      contact_id: target.id,
      expected_version: targetState.subject_version,
      expected_assignment_version: targetState.assignment_version,
      expected_generation: targetState.dialog_generation,
    },
  };
}

export function changeMembership(
  actor: RequestHeaders,
  id: string,
  patch: MessageBoxUpdateMembershipRequest,
): Promise<MessageBoxMembershipResponse> {
  return read(update(actor, id, patch), 200, MessageBoxMembershipResponse);
}

export async function expectErrorCode(
  request: Promise<Response>,
  status: number,
  code: string,
): Promise<void> {
  expect((await error(request, status)).code).toBe(code);
}

type MarkedSubject = Readonly<{ subject: HistorySubject; session: string }>;

export function mark(
  actor: RequestHeaders,
  parent: MarkedSubject,
  messageId: string,
  facts = parent,
): Promise<Response> {
  return http('POST', subjectPath(parent.subject.id, 'read'), actor, {
    session_id: facts.session,
    dialog_generation: facts.subject.generation,
    expected_assignment_version: 0,
    message_ids: [messageId],
  });
}

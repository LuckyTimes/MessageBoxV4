import {
  MessageBoxConnectorLogPageResponse,
  MessageBoxConnectorLogQuery,
  MessageBoxCreateProviderAccountRequest,
  MessageBoxProviderAccountCatalogResponse,
  MessageBoxProviderAccountHealthResponse,
  MessageBoxProviderAccountLifecycleRequest,
  MessageBoxProviderAccountResponse,
  MessageBoxProviderCapabilitiesResponse,
  MessageBoxRenameProviderAccountRequest,
  MessageBoxUuid,
  ProviderAuthActionResponse,
  ProviderAuthStateResponse,
  RecoverProviderAuthRequest,
  RefreshProviderAuthRequest,
  SetProviderAuthCredentialsRequest,
  StartProviderAuthRequest,
  SubmitProviderAuthCodeRequest,
  SubmitProviderAuthPasswordRequest,
} from '@app/contracts';
import type {
  MessageBoxCapabilityOperation,
  MessageBoxLocalSessionResponse,
  MessageBoxProvider,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';
import type { z } from 'zod';

export type AccountsAccess = Readonly<{
  scope: AccessScope;
  session: Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>;
}>;

export type AccountEdit =
  | Readonly<{ kind: 'rename'; name: string }>
  | Readonly<{ kind: 'set_enabled'; enabled: boolean }>
  | Readonly<{ kind: 'archive' }>;

export type AuthAction =
  | Readonly<{ kind: 'start' | 'refresh' | 'recover' }>
  | Readonly<{ kind: 'code' | 'password'; value: string }>
  | Readonly<{ kind: 'credentials'; appId: number; appHash: string }>;

const endpoint = '/v1/provider-accounts';
export const catalogLimit = 50;

function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new HttpFailure('configuration');
  return parsed.data;
}

function accountPath(accountId: string): string {
  return endpoint + '/' + input(MessageBoxUuid, accountId).toLowerCase();
}

type Request = Readonly<{ access: AccountsAccess; signal: AbortSignal }>;
function send<T>(
  { access, signal }: Request,
  endpoint: string,
  schema: z.ZodType<T>,
  write?: { method: 'POST' | 'PATCH'; body: unknown },
): Promise<T> {
  return requestJson({
    scope: access.scope,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    credentials: { mode: 'local', csrf: access.session.csrfToken },
    endpoint,
    schema,
    ...write,
  });
}

export async function readCatalog(
  request: Request,
  after: string | null,
): Promise<MessageBoxProviderAccountCatalogResponse> {
  const query = new URLSearchParams({ limit: String(catalogLimit) });
  if (after !== null) query.set('after', input(MessageBoxUuid, after));
  const path = endpoint + '?' + query.toString();
  const page = await send(request, path, MessageBoxProviderAccountCatalogResponse);
  let last = after ?? '';
  for (const { id } of page.accounts) {
    if (id <= last) throw new HttpFailure('protocol');
    last = id;
  }
  if (page.accounts.length > catalogLimit) throw new HttpFailure('protocol');
  return page;
}

export async function readHealth(
  request: Request,
  { id, provider }: MessageBoxProviderAccountResponse,
): Promise<MessageBoxProviderAccountHealthResponse> {
  const path = accountPath(id) + '/health';
  const health = await send(request, path, MessageBoxProviderAccountHealthResponse);
  if (health.accountId !== id || health.provider !== provider) throw new HttpFailure('protocol');
  return health;
}

export function readLogs(
  request: Request,
  accountId: string,
  options: MessageBoxConnectorLogQuery,
): Promise<MessageBoxConnectorLogPageResponse> {
  const { level, cursor } = input(MessageBoxConnectorLogQuery, options);
  const query = new URLSearchParams({ level });
  if (cursor !== undefined) query.set('cursor', cursor);
  const path = accountPath(accountId) + '/logs?' + query.toString();
  return send(request, path, MessageBoxConnectorLogPageResponse);
}

async function capabilitiesFor(request: Request, account: MessageBoxProviderAccountResponse) {
  const path = accountPath(account.id) + '/capabilities';
  const caps = await send(request, path, MessageBoxProviderCapabilitiesResponse);
  if (
    caps.accountId !== account.id ||
    caps.provider !== account.provider ||
    caps.accountGeneration !== account.accountGeneration ||
    caps.configVersion !== account.configVersion ||
    (caps.resourceRevision !== undefined && caps.resourceRevision !== account.resourceRevision)
  )
    throw new HttpFailure('protocol');
  return caps;
}

async function authorizationFor(request: Request, accountId: string) {
  const state = await send(request, accountPath(accountId) + '/auth', ProviderAuthStateResponse);
  if (state.accountId !== accountId) throw new HttpFailure('protocol');
  return state;
}

async function available<T>(pending: Promise<T>): Promise<T | null> {
  try {
    return await pending;
  } catch (error) {
    if (error instanceof HttpFailure && [401, 403].includes(error.status ?? 0)) throw error;
    return null;
  }
}

export type AccountDetails = Readonly<{
  account: MessageBoxProviderAccountResponse;
  auth: ProviderAuthStateResponse | null;
  capabilities: MessageBoxProviderCapabilitiesResponse | null;
}>;
export function canReadAuthorization(account: MessageBoxProviderAccountResponse): boolean {
  return account.enabled && !account.archived && account.readiness === 'unknown';
}

export async function readAccount(request: Request, accountId: string): Promise<AccountDetails> {
  const account = await send(request, accountPath(accountId), MessageBoxProviderAccountResponse);
  if (account.id !== accountId) throw new HttpFailure('protocol');
  // The authorization read takes an exclusive account lock.
  const auth = canReadAuthorization(account)
    ? await available(authorizationFor(request, accountId))
    : null;
  const capabilities = account.archived ? null : await available(capabilitiesFor(request, account));
  return { account, auth, capabilities };
}

export async function createAccount(
  request: Request,
  values: Readonly<{ name: string; provider: MessageBoxProvider }>,
): Promise<void> {
  const account = await send(request, endpoint, MessageBoxProviderAccountResponse, {
    method: 'POST',
    body: input(MessageBoxCreateProviderAccountRequest, values),
  });
  if (account.provider !== values.provider || account.name !== values.name || account.archived)
    throw new HttpFailure('protocol');
}

function reflectsEdit(account: MessageBoxProviderAccountResponse, edit: AccountEdit): boolean {
  switch (edit.kind) {
    case 'rename':
      return account.name === edit.name && !account.archived;
    case 'set_enabled':
      return account.enabled === edit.enabled && !account.archived;
    case 'archive':
      return account.archived && !account.enabled;
  }
}

export async function updateAccount(
  request: Request,
  account: MessageBoxProviderAccountResponse,
  edit: AccountEdit,
): Promise<void> {
  const path = accountPath(account.id);
  const expectedVersion = account.configVersion;
  const renamed = edit.kind === 'rename';
  const route = renamed ? path : path + '/lifecycle';
  const body = renamed
    ? input(MessageBoxRenameProviderAccountRequest, { name: edit.name, expectedVersion })
    : input(MessageBoxProviderAccountLifecycleRequest, { ...edit, expectedVersion });
  const result = await send(request, route, MessageBoxProviderAccountResponse, {
    method: renamed ? 'PATCH' : 'POST',
    body,
  });
  if (
    result.id !== account.id ||
    result.provider !== account.provider ||
    result.configVersion < expectedVersion ||
    !reflectsEdit(result, edit)
  )
    throw new HttpFailure('protocol');
}

function authBody(state: ProviderAuthStateResponse, action: AuthAction): unknown {
  const base = { expectedRevision: state.revision };
  const attempt = { ...base, attemptId: state.attemptId };
  switch (action.kind) {
    case 'start':
      return input(StartProviderAuthRequest, base);
    case 'refresh':
      return input(RefreshProviderAuthRequest, base);
    case 'recover':
      return input(RecoverProviderAuthRequest, base);
    case 'code':
      return input(SubmitProviderAuthCodeRequest, { ...attempt, code: action.value });
    case 'password':
      return input(SubmitProviderAuthPasswordRequest, { ...attempt, password: action.value });
    case 'credentials':
      return input(SetProviderAuthCredentialsRequest, {
        ...base,
        appId: action.appId,
        appHash: action.appHash,
      });
  }
}

function currentAttempt(
  result: ProviderAuthStateResponse,
  previous: ProviderAuthStateResponse,
  action: AuthAction['kind'],
): boolean {
  if (result.accountId !== previous.accountId || result.revision <= previous.revision) return false;
  if (action === 'start' || action === 'refresh')
    return (
      result.generation > previous.generation &&
      result.attemptId !== null &&
      result.attemptId !== previous.attemptId
    );
  return result.generation === previous.generation && result.attemptId === previous.attemptId;
}

export async function changeAuthorization(
  request: Request,
  state: ProviderAuthStateResponse,
  action: AuthAction,
): Promise<ProviderAuthActionResponse> {
  const route = accountPath(state.accountId) + '/auth/' + action.kind;
  const result = await send(request, route, ProviderAuthActionResponse, {
    method: 'POST',
    body: authBody(state, action),
  });
  if (!currentAttempt(result.state, state, action.kind)) throw new HttpFailure('protocol');
  return result;
}

function supportsAuth(
  caps: MessageBoxProviderCapabilitiesResponse,
  operation: MessageBoxCapabilityOperation,
): boolean {
  const fact = caps.facts.find(
    (entry) =>
      entry.operation === operation &&
      entry.direction === 'not_applicable' &&
      entry.chatKind === 'not_applicable',
  );
  if (fact?.support === true) return fact.readiness !== 'unavailable';
  // The server cannot observe live support before the first connection.
  const preConnection = caps.availability === 'unknown' || caps.availability === 'disconnected';
  return (
    preConnection &&
    fact?.support === null &&
    fact.presence === 'unobserved' &&
    fact.preservationSupport === true
  );
}

function credentialAction(
  provider: MessageBoxProvider,
  state: ProviderAuthStateResponse,
  expired: boolean,
): AuthAction['kind'] | null {
  if (provider === 'whatsapp') return null;
  if (!expired && state.attemptId) {
    if (state.phase === 'waiting_code') return 'code';
    if (state.phase === 'waiting_password') return 'password';
  }
  const canConfigure = ['credentials_required', 'idle', 'connected', 'error', 'expired'].includes(
    state.phase,
  );
  return provider === 'telegram' && canConfigure ? 'credentials' : null;
}

function qrAction(state: ProviderAuthStateResponse, expired: boolean): AuthAction['kind'] | null {
  if (state.phase === 'waiting_qr') return 'refresh';
  if (['idle', 'credentials_required', 'error', 'expired'].includes(state.phase)) return 'start';
  if (expired && ['waiting_code', 'waiting_password'].includes(state.phase)) return 'start';
  return null;
}

export function allowedActions(
  { account, auth: state, capabilities }: AccountDetails,
  expired: boolean,
): readonly AuthAction['kind'][] {
  if (!state || !capabilities) return [];
  const qr =
    account.connected !== true && supportsAuth(capabilities, 'auth.qr')
      ? qrAction(state, expired)
      : null;
  const credential = supportsAuth(capabilities, 'auth.credentials')
    ? credentialAction(account.provider, state, expired)
    : null;
  const disconnected = state.phase === 'connected' && account.connected === false;
  const recover = disconnected || ['uncertain', 'confirming', 'error'].includes(state.phase);
  const recovery =
    recover && supportsAuth(capabilities, 'account.saved_session_recovery')
      ? ('recover' as const)
      : null;
  return [qr, credential, recovery].filter((action) => action !== null);
}

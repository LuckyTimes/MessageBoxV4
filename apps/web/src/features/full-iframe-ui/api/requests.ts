import { cabinetAccess } from './cabinet-access';
import {
  MessageBoxSessionStateResponse,
  MessageBoxCabinetExchangeRequest,
  MessageBoxCabinetRevokeResponse,
  MessageBoxCurrentAccessResponse,
} from '@app/contracts';
import { HttpFailure, requestCabinetSsoExchange, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';
import type { MessageBoxCabinetExchangeResponse } from '@app/contracts';
import type { z } from 'zod';

export type WorkspaceScope = AccessScope & Required<Pick<AccessScope, 'cabinet'>>;

type CabinetExchange = z.infer<typeof MessageBoxCabinetExchangeResponse>;
interface CabinetRequests {
  credentials: () => { mode: 'bearer'; token: string };
  current: (signal: AbortSignal) => Promise<MessageBoxCurrentAccessResponse>;
  logout: (scope: AccessScope) => Promise<z.infer<typeof MessageBoxCabinetRevokeResponse>>;
}

export type CabinetPrincipal = Readonly<CabinetExchange['principal']>;

export function takeCabinetLaunch(input: unknown): MessageBoxCabinetExchangeRequest | null {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const codes = fragment.getAll('code');
  const hadQueryCode = url.searchParams.has('code');

  if (codes.length || hadQueryCode) {
    if (hadQueryCode) url.searchParams.delete('code');
    if (codes.length) {
      fragment.delete('code');
      url.hash = fragment.toString();
    }
    window.history.replaceState(window.history.state, '', url);
  }

  const launch = MessageBoxCabinetExchangeRequest.safeParse(input);
  if (!launch.success || hadQueryCode || codes.length !== 1 || launch.data.code !== codes[0])
    return null;
  return launch.data;
}

export function exchangeCabinet(
  input: MessageBoxCabinetExchangeRequest,
  scope: AccessScope,
): Promise<CabinetExchange> {
  return requestCabinetSsoExchange({ scope, input });
}

export function createCabinetRequests(bearer: string, scope: AccessScope): CabinetRequests {
  const credentials = Object.freeze({ mode: 'bearer', token: bearer } as const);
  const baseUrl = new URL('/api', window.location.origin).href;
  return {
    credentials: () => {
      scope.signal.throwIfAborted();
      return credentials;
    },
    current: (signal: AbortSignal) =>
      requestJson({
        endpoint: '/v1/cabinet-sso/current',
        credentials,
        scope,
        signal,
        baseUrl,
        schema: MessageBoxCurrentAccessResponse,
      }),
    logout: (logoutScope: AccessScope) =>
      requestJson({
        endpoint: '/v1/cabinet-sso/logout',
        method: 'POST',
        credentials,
        scope: logoutScope,
        baseUrl,
        schema: MessageBoxCabinetRevokeResponse,
      }),
  };
}

type CabinetScope = NonNullable<AccessScope['cabinet']>;
// The list, the catalog and the initial D05 observation require the same
// exclusive tenant fence. Keep them out of the selected history read in this
// frame. Current, logout, commands, ticket renewal and Calls never queue here.
function scheduleReads(): CabinetScope['schedule'] {
  let tail = Promise.resolve();
  return ({ endpoint, method = 'GET' }, read) => {
    if (method !== 'GET' && endpoint !== '/v1/realtime/subscriptions') return read();
    const route = endpoint.split('?')[0] ?? '';
    const serialized = [
      '/v1/subjects',
      '/v1/provider-accounts',
      '/v1/groups',
      '/v1/realtime/subscriptions',
    ];
    if (!serialized.includes(route) && !route.endsWith('/history')) return read();
    const result = tail.then(read);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
}

// The common console supplies a local freshness fence. Only T3 sends its revision.
export function cabinetScope(
  requests: CabinetRequests,
  principal: CabinetPrincipal,
  revoke: () => void,
): CabinetScope {
  const validate = cabinetAccess(principal);
  return Object.freeze({
    revision: principal.accessRevision,
    principal,
    revoke,
    credentials: requests.credentials,
    schedule: scheduleReads(),
    validate: (input, media) => {
      const { credentials } = input;
      if (
        credentials.mode !== 'bearer' ||
        credentials.token !== requests.credentials().token ||
        !credentials.token.startsWith('mbs1.')
      )
        throw new HttpFailure('closed');
      validate(input, media);
    },
  } satisfies CabinetScope);
}
type Current = MessageBoxSessionStateResponse;
export type Selection = Readonly<{ scope: WorkspaceScope; subjectId: string }>;

function read(scope: WorkspaceScope, signal: AbortSignal) {
  return {
    scope,
    credentials: scope.cabinet.credentials(),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  };
}

export async function readSession(
  { scope, subjectId }: Selection,
  signal: AbortSignal,
): Promise<Current> {
  const current = await requestJson({
    ...read(scope, signal),
    endpoint: '/v1/subjects/' + subjectId + '/session',
    schema: MessageBoxSessionStateResponse,
  });
  if (current.subject_id !== subjectId) throw new HttpFailure('protocol');
  return current;
}

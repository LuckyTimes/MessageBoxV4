import type { IncomingMessage } from 'node:http';
import { MessageBoxIntegrationOrigin } from '@app/contracts';
import type {
  LocalAuthenticationFacade,
  LocalCookieHeaders,
  LocalMutationHeaders,
} from '#modules/identity';
import { CabinetRequestFacade, type CabinetState } from '#modules/integrations';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

export class WorkspaceReadDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}

export class CabinetRead {
  readonly kind = 'full_iframe';
  constructor(
    readonly proof: object,
    readonly tenantId: string,
    readonly actorId: string,
    readonly current: (scope: TransactionScope) => Promise<CabinetState>,
  ) {}
}

export type WorkspaceRead = CabinetRead | Readonly<{ kind: 'local_cookie'; proof: unknown }>;

export function workspaceRead(credential: unknown): WorkspaceRead {
  return credential instanceof CabinetRead
    ? credential
    : { kind: 'local_cookie' as const, proof: credential };
}

export function resolveWorkspaceRead(
  credential: unknown,
  local: LocalAuthenticationFacade,
): Readonly<{ read: WorkspaceRead; tenantId: string }> {
  const read = workspaceRead(credential);
  const tenantId = read.kind === 'full_iframe' ? read.tenantId : local.resolve(read.proof).tenantId;
  return { read, tenantId };
}

export function requireCabinetReadOrigin(
  headers: IncomingMessage['headersDistinct'],
  origin: unknown,
): void {
  const expected = MessageBoxIntegrationOrigin.safeParse(origin);
  if (!expected.success) throw new WorkspaceReadDeniedError();
  const supplied = headers['origin'];
  if (supplied !== undefined) {
    if (supplied.length !== 1 || supplied[0] !== expected.data)
      throw new WorkspaceReadDeniedError();
    return;
  }
  // Same-origin browser GETs can omit Origin. Match the fixed TLS host and fetch metadata.
  const matches = (name: string, ...values: string[]) => {
    const field = headers[name];
    return field?.length === 1 && field[0] !== undefined && values.includes(field[0]);
  };
  if (
    !matches('host', expected.data.slice('https://'.length)) ||
    !matches('sec-fetch-site', 'same-origin') ||
    !matches('sec-fetch-mode', 'cors', 'same-origin') ||
    !matches('sec-fetch-dest', 'empty')
  )
    throw new WorkspaceReadDeniedError();
}

export function requireSingleCredential(request: IncomingMessage): void {
  const fields = request.headersDistinct;
  if (fields['authorization'] === undefined) return;
  if (fields['authorization'].length !== 1 || (fields['origin']?.length ?? 0) > 1)
    throw new WorkspaceReadDeniedError();
  if (!request.headers.authorization?.startsWith('Bearer mbs1.')) return;
  const mixed = ['cookie', 'x-csrf-token', 'x-messagebox-scope-revision'];
  if (mixed.some((name) => fields[name] !== undefined))
    throw new WorkspaceReadDeniedError();
}

export function workspaceKind(headers: { authorization: unknown }): 'full_iframe' | 'local_cookie' {
  if (headers.authorization === undefined) return 'local_cookie';
  if (typeof headers.authorization !== 'string' || !headers.authorization.startsWith('Bearer mbs1.'))
    throw new WorkspaceReadDeniedError();
  return 'full_iframe';
}

export type PrivateDeliveryHeaders = LocalCookieHeaders &
  Readonly<{
    origin?: unknown;
    revision?: unknown;
    csrfToken?: unknown;
    fields?: IncomingMessage['headersDistinct'];
  }>;
export type PrivateDeliveryMutationHeaders = PrivateDeliveryHeaders & LocalMutationHeaders;

export function actionHeaders(request: IncomingMessage): PrivateDeliveryMutationHeaders {
  requireSingleCredential(request);
  return Object.freeze({
    ...CabinetRequestFacade.headers(request),
    revision: request.headers['x-messagebox-scope-revision'],
  });
}

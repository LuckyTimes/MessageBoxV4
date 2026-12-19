import type { IncomingMessage } from 'node:http';
import { CabinetRequestFacade, type CabinetRequestHeaders, type CabinetSsoFacade } from '#modules/integrations';
import type { AppConfig } from '#platform/config/app-config';
import { DomainError } from '#shared/domain/domain-error';
import type { LocalMutationHeaders, LocalMutationSessionFacade } from '#modules/identity';
import type { AccessContextRequest } from '#modules/access';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';

export class CabinetAdminDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}

export type AdminReadHeaders = CabinetRequestHeaders;

export function adminReadHeaders(request: IncomingMessage): AdminReadHeaders {
  return CabinetRequestFacade.headers(request);
}

export class CabinetAdminSession {
  readonly kind = 'full_iframe';
  readonly binding: ReturnType<CabinetSsoFacade['resolve']>;
  constructor(
    readonly proof: object,
    private readonly cabinet: CabinetSsoFacade,
  ) {
    this.binding = cabinet.resolve(proof);
  }
  async revalidate(scope: TransactionScope): Promise<void> {
    await this.cabinet.requireSession(scope, this.proof);
  }
}

export function adminPrincipal(credential: unknown): AccessContextRequest {
  return credential instanceof CabinetAdminSession
    ? { kind: credential.kind, proof: credential.proof }
    : { kind: 'local_cookie', proof: credential };
}

function hasReadBody(fields: AdminReadHeaders['fields']): boolean {
  const length = fields?.['content-length'];
  return length !== undefined && (length.length !== 1 || length[0] !== '0');
}

export async function adminRead(
  headers: AdminReadHeaders,
  cabinet: CabinetSsoFacade | null,
  config: AppConfig | null,
  write = false,
): Promise<CabinetAdminSession> {
  const { fields } = headers;
  if (!cabinet || fields?.['transfer-encoding'] || (!write && hasReadBody(fields)))
    throw new CabinetAdminDenied();
  const token = CabinetRequestFacade.bearer(headers, config?.localAuthPublicOrigin, write);
  const proof = await cabinet.bearerProof(token);
  return new CabinetAdminSession(proof, cabinet);
}

type AdminMutation = Readonly<{
  binding: TrustedTenantBinding;
  proof: object;
  credential: object;
  revalidate(scope: TransactionScope): Promise<void>;
  finish(): void;
}>;

export async function prepareAdminMutation(
  headers: LocalMutationHeaders & AdminReadHeaders,
  sessions: LocalMutationSessionFacade,
  cabinet: CabinetSsoFacade | null,
  config: AppConfig | null,
): Promise<AdminMutation> {
  if (headers.authorization !== undefined) {
    const full = await adminRead(headers, cabinet, config, true);
    return {
      binding: full.binding,
      proof: full.proof,
      credential: full,
      revalidate: (scope: TransactionScope) => full.revalidate(scope),
      finish: () => undefined,
    };
  }
  const intent = await sessions.prepare(headers);
  try {
    const proof = sessions.proof(intent);
    return {
      binding: sessions.resolve(intent),
      proof,
      credential: proof,
      revalidate: (scope: TransactionScope) => sessions.revalidate(scope, intent),
      finish: () => {
        sessions.finish(intent);
      },
    };
  } catch (error) {
    sessions.finish(intent);
    throw error;
  }
}

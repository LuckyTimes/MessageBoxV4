import {
  CabinetRequestFacade,
  type CabinetRequestHeaders,
  type CabinetSsoFacade,
  type CabinetState,
  type DialogEmbedFacade,
} from '#modules/integrations';
import type { LocalMutationHeaders, LocalMutationSessionFacade } from '#modules/identity';
import type { AppConfig } from '#platform/config/app-config';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

type MediaHeaders = LocalMutationHeaders & CabinetRequestHeaders;

class MediaAccessDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}

export type CabinetMediaSession = Readonly<{
  proof: object;
  tenantId: string;
  current(scope: TransactionScope): Promise<CabinetState>;
}>;

export async function mediaSession(
  headers: MediaHeaders,
  cabinet: CabinetSsoFacade | null,
  config: AppConfig | null,
  write: boolean,
): Promise<CabinetMediaSession | null> {
  if (headers.authorization === undefined) return null;
  if (!cabinet) throw new MediaAccessDenied();
  const token = CabinetRequestFacade.bearer(headers, config?.localAuthPublicOrigin, write);
  const proof = await cabinet.bearerProof(token);
  return {
    proof,
    tenantId: cabinet.resolve(proof).tenantId,
    current: (scope: TransactionScope) => cabinet.requireSession(scope, proof),
  };
}

export function mediaKind(
  proof: unknown,
  cabinet: CabinetSsoFacade | null,
  dialog: DialogEmbedFacade,
): 'dialog_iframe' | 'full_iframe' | 'local_cookie' {
  if (dialog.owns(proof)) return 'dialog_iframe';
  return cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie';
}

export type AttachmentStage = Readonly<{
  proof: object;
  tenantId: string;
  revalidate(scope: TransactionScope): Promise<unknown>;
  finish(): void;
}>;

export async function attachmentStage(
  headers: MediaHeaders,
  local: LocalMutationSessionFacade,
  full: CabinetMediaSession | null,
): Promise<AttachmentStage> {
  if (full) return { ...full, revalidate: full.current, finish: () => undefined };
  const intent = await local.prepare(headers);
  try {
    return {
      proof: local.proof(intent),
      tenantId: local.resolve(intent).tenantId,
      revalidate: (scope) => local.revalidate(scope, intent),
      finish: () => {
        local.finish(intent);
      },
    };
  } catch (error) {
    local.finish(intent);
    throw error;
  }
}

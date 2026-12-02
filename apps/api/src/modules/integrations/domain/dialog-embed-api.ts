import { DomainError } from '#shared/domain/domain-error';
import type { CabinetLocalAuthority } from './cabinet-sso.js';
export class DialogDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
export class DialogUnavailable extends DomainError {
  readonly code = 'LAUNCH_UNAVAILABLE';
  readonly kind = 'gone';
  constructor() {
    super('Launch unavailable.');
  }
}
export class DialogScopeConflict extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Refresh the dialogue snapshot.');
  }
}
export type DialogAssertionReplay = Readonly<{
  integrationId: string;
  jtiHash: string;
  retainUntil: string;
  confirmationHash?: string;
}>;

export type DialogSdkCorrelation = Readonly<{
  schemaVersion: 1;
  instanceId: string;
  generation: number;
  requestNonce: string;
}>;

export type DialogSdkGrant = Readonly<{
  externalSessionHash: string;
  binding?: Readonly<{ correlation: DialogSdkCorrelation; expiresAt: string }>;
}>;

export type DialogState = Readonly<{
  id: string;
  tenantId: string;
  integrationId: string;
  userId: string;
  mappingId: string;
  integrationRevision: number;
  mappingRevision: number;
  subject: string;
  parentOrigin: string;
  subjectId: string;
  scopeRevision: number;
  codeHash: string;
  tokenHash: string | null;
  expiresAt: string;
  assertionExpiresAt: string;
  consumed: boolean;
  revoked: boolean;
  local: CabinetLocalAuthority;
  sdkGrant?: DialogSdkGrant;
}>;

export function assertDialogLive(
  kind: 'launch' | 'code' | 'bearer' | 'read',
  state: DialogState,
): void {
  const liveUntil = Math.min(Date.parse(state.expiresAt), Date.parse(state.assertionExpiresAt));
  if (state.revoked || !(liveUntil > Date.now())) throw new DialogUnavailable();
  if (kind !== 'launch' && state.consumed !== (kind !== 'code')) throw new DialogUnavailable();
}

export function assertDialogSdkBindingLive(grant: DialogSdkGrant | undefined): void {
  if (grant && (!grant.binding || Date.parse(grant.binding.expiresAt) <= Date.now()))
    throw new DialogUnavailable();
}

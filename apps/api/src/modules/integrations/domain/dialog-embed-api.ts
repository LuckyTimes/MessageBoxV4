import type { IntegrationMapping } from './integration-admin.js';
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
  callMediaRevision?: number;
  codeHash: string;
  tokenHash: string | null;
  expiresAt: string;
  assertionExpiresAt: string;
  consumed: boolean;
  revoked: boolean;
  local: CabinetLocalAuthority;
  // Absent before admission and on older grants, which must be relaunched.
  accessConfigVersion?: number;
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

/** Only a bearer for the same issued scope can use its server-side D05 grant. */
export function assertDialogCallMedia(issued: DialogState, current: DialogState): void {
  if (
    !current.tokenHash ||
    issued.tokenHash !== current.tokenHash ||
    issued.callMediaRevision !== issued.scopeRevision ||
    issued.id !== current.id ||
    issued.subjectId !== current.subjectId ||
    issued.scopeRevision !== current.scopeRevision ||
    current.callMediaRevision !== current.scopeRevision
  )
    throw new DialogDenied();
}

export function assertDialogSdkBindingLive(grant: DialogSdkGrant | undefined): void {
  if (grant && (!grant.binding || Date.parse(grant.binding.expiresAt) <= Date.now()))
    throw new DialogUnavailable();
}

export function requireDialogMapping(mapping: IntegrationMapping | null, state: DialogState): void {
  if (
    !mapping?.enabled ||
    mapping.deleted ||
    mapping.revision !== state.mappingRevision ||
    mapping.userId !== state.userId ||
    mapping.subject !== state.subject
  )
    throw new DialogDenied();
}

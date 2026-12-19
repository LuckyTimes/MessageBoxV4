import type { IntegrationMapping, IntegrationState } from './integration-admin.js';
import { DomainError } from '#shared/domain/domain-error';
export class CabinetDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
export class CabinetLaunchUnavailable extends DomainError {
  readonly code = 'LAUNCH_UNAVAILABLE';
  readonly kind = 'gone';
  constructor() {
    super('Launch unavailable.');
  }
}
export type CabinetLocalAuthority = Readonly<{
  membershipId: string;
  membershipRevision: string;
  credentialRevision: string;
  authRevision: string;
  lifecycleRevision: number;
  role: 'manager' | 'supervisor' | 'tenant_admin';
}>;
export type CabinetState = Readonly<{
  id: string;
  tenantId: string;
  integrationId: string;
  userId: string;
  mappingId: string;
  integrationRevision: number;
  mappingRevision: number;
  subject: string;
  parentOrigin: string;
  externalHash: string;
  jtiHash: string;
  codeHash: string;
  tokenHash: string | null;
  expiresAt: string;
  assertionExpiresAt: string;
  consumed: boolean;
  revoked: boolean;
  local: CabinetLocalAuthority;
  lineageId: string;
  lineageGeneration: number;
  predecessorId: string | null;
}>;
export type CabinetCandidate = Readonly<{
  tenantId: string;
  integrationId: string;
  secret: string;
}>;

export function requireLifetime(state: CabinetState): void {
  if (
    Date.parse(state.expiresAt) <= Date.now() ||
    Date.parse(state.assertionExpiresAt) <= Date.now()
  )
    throw new CabinetLaunchUnavailable();
}

export function sameLocal(a: CabinetLocalAuthority, b: CabinetLocalAuthority): boolean {
  return (
    a.membershipId === b.membershipId &&
    a.membershipRevision === b.membershipRevision &&
    a.credentialRevision === b.credentialRevision &&
    a.authRevision === b.authRevision &&
    a.lifecycleRevision === b.lifecycleRevision &&
    a.role === b.role
  );
}

export function requireCabinetConfiguration(
  state: CabinetState,
  config: IntegrationState | null,
  mapping: IntegrationMapping | null,
): void {
  requireCabinetIntegration(state, config);
  if (
    !mapping?.enabled ||
    mapping.deleted ||
    mapping.revision !== state.mappingRevision ||
    mapping.userId !== state.userId ||
    mapping.subject !== state.subject
  )
    throw new CabinetDenied();
}

function requireCabinetIntegration(state: CabinetState, config: IntegrationState | null): void {
  if (
    !config?.enabled ||
    config.deleted ||
    config.revision !== state.integrationRevision ||
    !config.config.cabinetAudience ||
    !config.config.logoutMode ||
    !config.config.origins.includes(state.parentOrigin)
  )
    throw new CabinetDenied();
}

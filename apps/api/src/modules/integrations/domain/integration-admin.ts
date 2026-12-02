import { DomainError } from '#shared/domain/domain-error';
export type IntegrationConfig = Readonly<{
  name: string;
  issuer: string;
  cabinetAudience: string | null;
  dialogAudience: string | null;
  keys: readonly Readonly<{ id: string; publicKey: string }>[];
  origins: readonly string[];
  logoutMode: 'bounded' | 'backchannel' | null;
}>;
export type IntegrationState = Readonly<{
  id: string;
  tenantId: string;
  config: IntegrationConfig;
  enabled: boolean;
  deleted: boolean;
  revision: number;
  tokenHash: string;
}>;
export type IntegrationMapping = Readonly<{
  id: string;
  tenantId: string;
  integrationId: string;
  subject: string;
  userId: string;
  enabled: boolean;
  deleted: boolean;
  revision: number;
}>;
export type IntegrationCommand =
  | Readonly<{ operation: 'list'; limit: number; after?: string }>
  | Readonly<{ operation: 'read'; id: string }>
  | Readonly<{ operation: 'mappings'; id: string; limit: number; after?: string }>
  | Readonly<{ operation: 'create'; id: string; config: IntegrationConfig }>
  | Readonly<{
      operation: 'update';
      id: string;
      expectedRevision: number;
      config: IntegrationConfig;
      enabled: boolean;
    }>
  | Readonly<{ operation: 'rotate' | 'delete'; id: string; expectedRevision: number }>
  | Readonly<{
      operation: 'put_mapping';
      id: string;
      mappingId: string;
      expectedRevision: number;
      subject: string;
      userId: string;
      enabled: boolean;
    }>
  | Readonly<{
      operation: 'delete_mapping';
      id: string;
      mappingId: string;
      expectedRevision: number;
    }>;
export class IntegrationDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Integration access is not permitted.');
  }
}
export class IntegrationMissingError extends DomainError {
  readonly code = 'INTEGRATION_NOT_FOUND';
  readonly kind = 'not_found';
  constructor() {
    super('Integration was not found.');
  }
}
export class IntegrationConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Integration state changed; read current state before retrying.');
  }
}
export class IntegrationInvalidError extends DomainError {
  readonly code = 'INVALID_INTEGRATION';
  readonly kind = 'validation';
  constructor() {
    super('Integration configuration is invalid.');
  }
}
export function nextIntegration(current: IntegrationState, expected: number): IntegrationState {
  if (current.deleted) throw new IntegrationMissingError();
  if (current.revision !== expected || expected >= Number.MAX_SAFE_INTEGER - 1)
    throw new IntegrationConflictError();
  return { ...current, revision: current.revision + 1 };
}
export function requireEnabledConfiguration(config: IntegrationConfig): void {
  if (!config.logoutMode || (!config.cabinetAudience && !config.dialogAudience))
    throw new IntegrationInvalidError();
}
export function projectIntegration(
  state: IntegrationState,
): Readonly<{ id: string; config: IntegrationConfig; enabled: boolean; revision: number }> {
  return {
    id: state.id,
    config: structuredClone(state.config),
    enabled: state.enabled,
    revision: state.revision,
  };
}
export function projectMapping(
  state: IntegrationMapping,
): Readonly<{ id: string; subject: string; userId: string; enabled: boolean; revision: number }> {
  return {
    id: state.id,
    subject: state.subject,
    userId: state.userId,
    enabled: state.enabled,
    revision: state.revision,
  };
}

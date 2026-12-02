import { DomainError } from '#shared/domain/domain-error';
import type { ProviderAccount } from './provider-accounts.js';

export class PlatformConnectorUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Connector configuration is unavailable.');
  }
}
export class InvalidPlatformConnectorConfigurationError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Connector configuration is invalid.');
  }
}
export class PlatformConnectorConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Connector configuration changed.');
  }
}

export type ConnectorRuntimeReadiness = 'ready' | 'unavailable' | 'unknown';

export abstract class ConnectorRuntimeHealth {
  /** Observes the current authenticated binding through a read-only native source. */
  abstract read(account: ProviderAccount, signal: AbortSignal): Promise<ConnectorRuntimeReadiness>;
}

export const connectorLogLevels = ['info', 'warning', 'error'] as const;
export type ConnectorLogLevel = (typeof connectorLogLevels)[number];
export type ConnectorLogFilter = 'all' | ConnectorLogLevel;
export const connectorLogPageSize = 50;
export const connectorLogOperations = [
  'account_create',
  'account_update',
  'account_delete',
  'message_history',
  'message_live',
  'message_status',
  'account_state',
  'auth_command',
  'account_stop',
  'media_load',
  'pipeline_refresh',
  'pipeline_events',
  'pipeline_ack',
  'pipeline_media',
] as const;
export const connectorLogDirections = ['system', 'inbound', 'outbound'] as const;
export const connectorLogOutcomes = ['info', 'success', 'error', 'pending'] as const;
export const connectorLogCodes = [
  'connector_unavailable',
  'connector_unconfigured',
  'connector_protocol',
  'event_scope',
  'event_schema',
  'event_payload',
  'document_too_large',
  'media_incomplete',
  'document_storage',
  'cursor_expired',
  'connection_time_missing',
  'account_deleted',
  'account_disconnected',
  'unconfirmed_send',
  'operation_rejected',
] as const;

export type ConnectorLogEntry = Readonly<{
  id: string;
  occurredAt: string;
  level: ConnectorLogLevel;
  operation: (typeof connectorLogOperations)[number];
  direction: (typeof connectorLogDirections)[number];
  outcome: (typeof connectorLogOutcomes)[number];
  code: (typeof connectorLogCodes)[number] | null;
  httpStatus: number | null;
}>;

export class ConnectorLogCursorExpiredError extends DomainError {
  readonly code = 'CURSOR_EXPIRED';
  readonly kind = 'conflict';
  constructor() {
    super('Account log cursor is unavailable.');
  }
}

export class ConnectorDiagnosticsUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Account diagnostics are unavailable.');
  }
}

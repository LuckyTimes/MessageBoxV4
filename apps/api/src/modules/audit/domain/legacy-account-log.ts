export const legacyAccountLogOperations = [
  'account_create',
  'account_update',
  'account_delete',
  'account_state',
  'auth_command',
  'message_live',
  'message_history',
  'message_status',
  'media_load',
  'pipeline_refresh',
  'pipeline_events',
  'pipeline_ack',
  'pipeline_media',
  'historical_message',
  'historical_account',
  'historical_history',
  'historical_status',
  'historical_event',
  'dialog_delete',
  'dialog_purge',
] as const;
export const legacyAccountLogLevels = ['info', 'warning', 'error'] as const;
export const legacyAccountLogDirections = ['inbound', 'outbound', 'system'] as const;
export const legacyAccountLogOutcomes = ['success', 'pending', 'error', 'info'] as const;
export const legacyAccountLogCodes = [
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
export const legacyAccountLogDedupe = '^(?:[0-9a-f]{32}|[0-9a-f]{64}|event:[0-9a-f]{32})$';

export type LegacyAccountLogRow = Readonly<{
  id: string;
  company_id: string;
  account_id: string;
  occurred_at: string;
  level: (typeof legacyAccountLogLevels)[number];
  operation: (typeof legacyAccountLogOperations)[number];
  direction: (typeof legacyAccountLogDirections)[number];
  outcome: (typeof legacyAccountLogOutcomes)[number];
  code: (typeof legacyAccountLogCodes)[number] | null;
  http_status: number | null;
  dedupe_key: string | null;
}>;

export type LegacyAccountLogBoundary = Pick<LegacyAccountLogRow, 'id' | 'occurred_at'>;

export type LegacyAccountLogMapping = Readonly<{
  sourceDatabaseId: string;
  sourceCompanyId: string;
  sourceAccountId: string;
  tenantId: string;
  accountId: string;
}>;

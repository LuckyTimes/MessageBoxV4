import { z } from 'zod';
import { MessageBoxCapabilityReadiness, MessageBoxProvider } from './capabilities.js';
import { MessageBoxTimestamp, MessageBoxUuid } from './ids.js';
import { MessageBoxProviderCapabilitiesResponse } from './provider-contract.js';

export const MessageBoxProviderAccountHealthResponse = z.strictObject({
  accountId: MessageBoxUuid,
  provider: MessageBoxProvider,
  connected: z.boolean().nullable(),
  runtimeReadiness: MessageBoxCapabilityReadiness,
});
export type MessageBoxProviderAccountHealthResponse = z.infer<
  typeof MessageBoxProviderAccountHealthResponse
>;

export const MessageBoxProviderAccountHealthQuery = z.strictObject({
  include: z.literal('history').optional(),
});
export type MessageBoxProviderAccountHealthQuery = z.infer<
  typeof MessageBoxProviderAccountHealthQuery
>;

export const MessageBoxProviderAccountHistoryState = z.enum([
  'not_requested',
  'loading',
  'partial',
  'complete',
  'failed',
  'unsupported',
  'unknown',
]);

export const MessageBoxProviderAccountHistory = z.discriminatedUnion('freshness', [
  z.strictObject({
    freshness: z.literal('current'),
    state: MessageBoxProviderAccountHistoryState,
    observedAt: z.iso.datetime({ offset: true }),
  }),
  z.strictObject({
    freshness: z.enum(['unknown', 'stale']),
    state: z.null(),
    observedAt: z.null(),
  }),
]);
export type MessageBoxProviderAccountHistory = z.infer<typeof MessageBoxProviderAccountHistory>;

export const MessageBoxProviderAccountHealthWithHistoryResponse =
  MessageBoxProviderAccountHealthResponse.extend({ history: MessageBoxProviderAccountHistory });
export type MessageBoxProviderAccountHealthWithHistoryResponse = z.infer<
  typeof MessageBoxProviderAccountHealthWithHistoryResponse
>;

export const MessageBoxConnectorHealthResponse = MessageBoxProviderAccountHealthResponse.extend({
  capabilities: MessageBoxProviderCapabilitiesResponse,
});
export type MessageBoxConnectorHealthResponse = z.infer<typeof MessageBoxConnectorHealthResponse>;

const logLevel = z.enum(['info', 'warning', 'error']);
const logCursor = z
  .string()
  .max(1028)
  .regex(/^cl1\.[A-Za-z0-9_-]+$/);
export const MessageBoxConnectorLogQuery = z.strictObject({
  level: z.enum(['all', ...logLevel.options]).default('all'),
  cursor: logCursor.optional(),
});
export type MessageBoxConnectorLogQuery = z.infer<typeof MessageBoxConnectorLogQuery>;

const logEntry = z.strictObject({
  id: MessageBoxUuid,
  occurredAt: MessageBoxTimestamp,
  level: logLevel,
  operation: z.enum([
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
  ]),
  direction: z.enum(['system', 'inbound', 'outbound']),
  outcome: z.enum(['info', 'success', 'error', 'pending']),
  code: z
    .enum([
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
    ])
    .nullable(),
  httpStatus: z.int().min(100).max(599).nullable(),
});

export const MessageBoxConnectorLogPageResponse = z.strictObject({
  items: z.array(logEntry).max(50),
  nextCursor: logCursor.nullable(),
});
export type MessageBoxConnectorLogPageResponse = z.infer<typeof MessageBoxConnectorLogPageResponse>;

const connectorEndpoint = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .regex(/^https?:\/\/[^/?#@\\\s]+$/u);
const connectorConfigVersion = z.int().min(0);

export const MessageBoxPatchPlatformConnectorConfigurationRequest = z.strictObject({
  endpoint: connectorEndpoint,
  expectedVersion: connectorConfigVersion,
});
export type MessageBoxPatchPlatformConnectorConfigurationRequest = z.infer<
  typeof MessageBoxPatchPlatformConnectorConfigurationRequest
>;

export const MessageBoxPlatformConnectorConfigurationResponse = z.strictObject({
  approvedEndpoint: connectorEndpoint,
  endpoint: connectorEndpoint.nullable(),
  configVersion: connectorConfigVersion,
});
export type MessageBoxPlatformConnectorConfigurationResponse = z.infer<
  typeof MessageBoxPlatformConnectorConfigurationResponse
>;

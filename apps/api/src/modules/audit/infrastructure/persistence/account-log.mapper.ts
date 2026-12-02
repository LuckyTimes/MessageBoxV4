import { z } from 'zod';
const inputSchema = z.strictObject({
  accountId: z.uuid(),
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
  level: z.enum(['info', 'warning', 'error']),
  code: z.string().nullable(),
  httpStatus: z.number().int().nullable(),
  dedupe: z.string().max(1024).nullable(),
  throttle: z.boolean(),
});
const safeCodes = new Set([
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
]);
export type SafeAccountLog = z.infer<typeof inputSchema>;
export function mapAccountLog(input: unknown): Readonly<SafeAccountLog> | null {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return null;
  const value = parsed.data;
  return Object.freeze({
    ...value,
    code: value.code === null || safeCodes.has(value.code) ? value.code : 'operation_rejected',
    httpStatus:
      value.httpStatus !== null && value.httpStatus >= 100 && value.httpStatus <= 599
        ? value.httpStatus
        : null,
  });
}

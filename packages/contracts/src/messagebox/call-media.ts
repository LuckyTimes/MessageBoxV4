import { z } from 'zod';
import { MessageBoxCallContext } from './call-control.js';
import { MessageBoxTimestamp, MessageBoxUuid } from './ids.js';

export const MessageBoxCallMediaTicket = z.string().regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/);
export const MessageBoxCallMediaTicketRequest = MessageBoxCallContext.extend({
  call_id: MessageBoxUuid,
  direction: z.enum(['incoming', 'outgoing']),
  expected_revision: z.int().positive(),
});
export type MessageBoxCallMediaTicketRequest = z.infer<typeof MessageBoxCallMediaTicketRequest>;

export const MessageBoxCallMediaRenewRequest = MessageBoxCallMediaTicketRequest;
export type MessageBoxCallMediaRenewRequest = z.infer<typeof MessageBoxCallMediaRenewRequest>;

export const MessageBoxCallMediaTicketResponse = z.strictObject({
  ticket: MessageBoxCallMediaTicket,
  expires_at: MessageBoxTimestamp,
});
export type MessageBoxCallMediaTicketResponse = z.infer<typeof MessageBoxCallMediaTicketResponse>;

export const MessageBoxCallMediaRenewResponse = z.strictObject({
  lease_expires_at: MessageBoxTimestamp,
});
export type MessageBoxCallMediaRenewResponse = z.infer<typeof MessageBoxCallMediaRenewResponse>;

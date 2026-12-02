import { createHash, createHmac, randomUUID } from 'node:crypto';
import { MessageBoxPrivateProviderReadPath } from '@app/contracts';
import type { ProviderReceiptKey } from '../../src/platform/config/env.schema.js';
export const receiptPath = MessageBoxPrivateProviderReadPath;
export interface SignedReceipt {
  readonly body: Buffer;
  readonly headers: Record<string, string>;
}
export function receiptBody(
  peer = '123456789',
  operation: 'scope' | 'receipt' = 'receipt',
): Record<string, string | number> {
  const common = {
    version: 1,
    operation,
    provider: 'telegram',
    receipt_kind: 'recipient_read',
    direction: 'outbox',
    peer_kind: 'private_user',
    peer_id: peer,
    account_generation: '0',
    event_id: randomUUID(),
  };
  return operation === 'scope' ? common : { ...common, max_message_id: 10, route_epoch: '0' };
}
export function signReceipt(
  key: ProviderReceiptKey,
  input: unknown = receiptBody(),
  timestamp = String(Math.floor(Date.now() / 1000)),
): SignedReceipt {
  const body = Buffer.isBuffer(input) ? input : Buffer.from(JSON.stringify(input));
  const domain = [
    'messagebox-provider-read-v1',
    'POST',
    receiptPath,
    key.keyId,
    timestamp,
    createHash('sha256').update(body).digest('hex'),
  ].join('\n');
  return {
    body,
    headers: {
      'content-type': 'application/json',
      'content-length': String(body.length),
      'x-messagebox-receipt-key-id': key.keyId,
      'x-messagebox-receipt-timestamp': timestamp,
      'x-messagebox-receipt-signature': createHmac('sha256', Buffer.from(key.secret, 'base64url'))
        .update(domain)
        .digest('base64url'),
    },
  };
}

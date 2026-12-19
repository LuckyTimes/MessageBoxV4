import { actionHeaders } from '../application/cabinet-credentials.js';
import type { IncomingMessage } from 'node:http';
import type { PrivateDeliveryHeaders } from '../application/private-delivery-credentials.js';

export function privateDeliveryHeaders(request: IncomingMessage): PrivateDeliveryHeaders {
  return actionHeaders(request);
}

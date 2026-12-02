import type { VerifiedDeliveryEvent } from '../../src/modules/connections/domain/delivery-observation.js';
export type DeliveryControl = Readonly<{
  type: 'delivery';
  action: 'lookup' | 'receive' | 'reconcile';
  outcome?: 'accepted' | 'delivered' | 'failed' | 'unavailable' | 'timeout';
  event?: VerifiedDeliveryEvent;
  messageId?: string;
  cookie?: string;
  csrf?: string;
  retryable?: boolean;
  externalId?: string | null;
}>;

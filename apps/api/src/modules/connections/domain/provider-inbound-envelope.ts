import type { NativeExternalMessage } from './provider-inbound-values-1.js';
import type { NativeDelivery } from './provider-inbound-values-1.js';
import type { NativeAuthFlow } from './provider-inbound-values-1.js';
import type { NativeHistoryInfo } from './provider-inbound-values-1.js';
import type { NativeConversationMetadata } from './provider-inbound-values-1.js';
import type { NativeContactStory } from './provider-inbound-values-2.js';
import type { NativeReadReceipt } from './provider-inbound-values-2.js';
import type { NativeCallHistoryEvent } from './provider-inbound-values-2.js';
type NativeEnvelopeBase = Readonly<{
  schema_version: '1';
  event_id: string;
  account_id: string;
  occurred_at: string;
}>;
export type NativeInboundEnvelope =
  | (NativeEnvelopeBase & Readonly<{ kind: 'message'; payload: NativeExternalMessage }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'status'; payload: NativeDelivery }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'account'; payload: NativeAuthFlow }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'history'; payload: NativeHistoryInfo }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'conversation'; payload: NativeConversationMetadata }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'contact_story'; payload: NativeContactStory }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'read_receipt'; payload: NativeReadReceipt }>)
  | (NativeEnvelopeBase & Readonly<{ kind: 'call'; payload: NativeCallHistoryEvent }>);
export type NativeInboundPage = Readonly<{
  items: readonly NativeInboundEnvelope[];
  next_cursor: string;
  has_more: boolean;
}>;

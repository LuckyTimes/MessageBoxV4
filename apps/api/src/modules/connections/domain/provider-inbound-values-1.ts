export type NativeIdentity = Readonly<{
  messenger: 'whatsapp' | 'telegram' | 'max';
  external_peer_id: string;
  username: string | null;
  phone: string | null;
}>;
export type NativeError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  details: Readonly<Record<string, never>>;
}>;
export type NativeMedia = Readonly<{
  media_id: string;
  name: string;
  size: number;
  mime_type: string;
  kind?: 'document' | 'voice' | 'image' | 'video' | 'audio' | 'sticker';
  duration_ms?: number;
  state?: 'pending' | 'available' | 'failed' | 'unsupported';
  retry_at?: string | null;
  error?: NativeError | null;
}>;
export type NativePollContent = Readonly<{
  kind: 'poll';
  question: string;
  options: readonly string[];
  selectable_options_count?: number;
}>;
export type NativeContactContentItem = Readonly<{ display_name: string; vcard: string }>;
export type NativeContactsContent = Readonly<{
  kind: 'contacts';
  items: readonly NativeContactContentItem[];
}>;
export type NativeLocationContent = Readonly<{
  kind: 'location';
  latitude: number;
  longitude: number;
  name?: string | null;
  address?: string | null;
}>;
export type NativeMessageContent =
  NativePollContent | NativeContactsContent | NativeLocationContent;
export type NativeExternalMessage = Readonly<{
  external_conversation_id: string;
  external_message_id: string;
  identity: NativeIdentity;
  direction: 'inbound' | 'outbound';
  source: 'live' | 'history';
  occurred_at: string;
  text: string | null;
  documents: readonly NativeMedia[];
  unsupported_type: string | null;
  idempotency_key: string | null;
  content?: NativeMessageContent | null;
  conversation_kind?: 'direct' | 'group' | 'channel' | 'unknown';
  sender?: NativeIdentity | null;
  conversation_title?: string | null;
}>;
export type NativeDelivery = Readonly<{
  external_conversation_id: string;
  external_message_id: string | null;
  idempotency_key: string | null;
  status: 'accepted' | 'delivered' | 'failed' | 'unknown';
  error: NativeError | null;
}>;
export type NativeTransportStatus = Readonly<{
  state:
    | 'waiting_network'
    | 'connecting'
    | 'connected'
    | 'reconnecting'
    | 'auth_required'
    | 'expired'
    | 'blocked'
    | 'error';
  code?:
    | null
    | 'network_unavailable'
    | 'provider_unavailable'
    | 'authentication_required'
    | 'session_expired'
    | 'account_blocked'
    | 'transport_error';
  retry_at?: string | null;
}>;
export type NativeAuthFlow = Readonly<{
  state: 'waiting' | 'expired' | 'confirming' | 'connected' | 'disconnected' | 'error';
  qr_data: string | null;
  expires_at: string | null;
  required_fields: readonly ('api_id' | 'api_hash' | 'password' | 'code')[];
  error: NativeError | null;
  first_connected_at?: string | null;
  transport?: NativeTransportStatus;
}>;
export type NativeHistoryInfo = Readonly<{
  state:
    'not_requested' | 'loading' | 'partial' | 'complete' | 'failed' | 'unsupported' | 'unknown';
  limitation: string | null;
  error: NativeError | null;
}>;
export type NativeConversationMetadata = Readonly<{
  external_conversation_id: string;
  title: string;
  kind?: 'direct' | 'group' | 'channel' | 'unknown';
}>;
export type NativeStoryTextContent = Readonly<{ kind: 'text'; text: string }>;
export type NativeStoryImageContent = Readonly<{
  kind: 'image';
  media: NativeMedia;
  text?: string | null;
}>;
export type NativeStoryVideoContent = Readonly<{
  kind: 'video';
  media: NativeMedia;
  text?: string | null;
}>;
export type NativeStoryContent =
  NativeStoryTextContent | NativeStoryImageContent | NativeStoryVideoContent;
export type NativeContactStoryCreate = Readonly<{
  action: 'create';
  external_story_id: string;
  author: NativeIdentity;
  occurred_at: string;
  published_at: string;
  expires_at: string;
  content: NativeStoryContent;
  author_aliases?: readonly string[];
}>;
